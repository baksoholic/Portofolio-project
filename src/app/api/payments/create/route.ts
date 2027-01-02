import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sendOrderEmail } from "@/lib/email";
import { createPaymentTransaction } from "@/lib/payments";
import { getSiteSettings } from "@/lib/queries";
import {
  buildOrderPath,
  checkRateLimit,
  createOrderAccessToken,
  getCanonicalAppOrigin,
  getClientIp,
} from "@/lib/security";
import { generateInvoiceNumber } from "@/lib/utils";
import { checkoutSchema } from "@/lib/validators";

const CHECKOUT_WINDOW_MS = 10 * 60 * 1000;

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const ipLimit = checkRateLimit("checkout-ip", ip, 8, CHECKOUT_WINDOW_MS);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan checkout. Silakan coba lagi beberapa menit lagi." },
        { status: 429, headers: { "Retry-After": String(ipLimit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data checkout belum lengkap atau tidak valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { customerName, customerEmail, customerPhone, organization, notes, items } = parsed.data;
    const emailLimit = checkRateLimit(
      "checkout-email",
      customerEmail.toLowerCase(),
      4,
      CHECKOUT_WINDOW_MS
    );
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: "Batas pembuatan invoice untuk email ini tercapai. Silakan cek inbox atau coba lagi nanti." },
        { status: 429, headers: { "Retry-After": String(emailLimit.retryAfterSeconds) } }
      );
    }

    const packageIds = Array.from(new Set(items.map((i) => i.packageId)));

    // Fetch authoritative prices from database (NEVER trust client price!)
    const dbPackages = await db.pricingPackage.findMany({
      where: {
        id: { in: packageIds },
        isActive: true,
      },
      include: {
        product: {
          select: { id: true, name: true, slug: true },
        },
      },
    });

    if (dbPackages.length !== packageIds.length) {
      return NextResponse.json(
        { error: "Salah satu paket layanan tidak ditemukan atau sudah tidak aktif." },
        { status: 400 }
      );
    }

    const pkgById = new Map(dbPackages.map((p) => [p.id, p]));
    const settings = await getSiteSettings();

    // Build order item snapshots & recompute total strictly server-side
    let subtotalIdr = 0;
    const orderItemsData = items.map((reqItem) => {
      const pkg = pkgById.get(reqItem.packageId)!;
      const isGlobalContactOnly = settings.priceDisplayMode === "CONTACT_FOR_PRICE";
      const isCustomQuote = isGlobalContactOnly || !pkg.isPriceVisible || pkg.priceIdr <= 0;
      const unitPriceIdr = isCustomQuote ? 0 : pkg.priceIdr;
      const lineTotalIdr = unitPriceIdr * reqItem.quantity;
      subtotalIdr += lineTotalIdr;

      return {
        productId: pkg.product?.id ?? null,
        packageId: pkg.id,
        productName: pkg.product?.name ?? "Layanan Umum Educatech",
        packageName: pkg.name,
        packageType: pkg.type,
        unitPriceIdr,
        quantity: reqItem.quantity,
        lineTotalIdr,
        isCustomQuote,
      };
    });

    // Generate cryptographically random invoice number
    let invoiceNumber = generateInvoiceNumber();
    for (let attempt = 0; attempt < 5; attempt++) {
      const existing = await db.order.findUnique({ where: { invoiceNumber } });
      if (!existing) break;
      invoiceNumber = generateInvoiceNumber();
    }

    const accessToken = createOrderAccessToken(invoiceNumber);
    const orderPath = buildOrderPath(invoiceNumber, accessToken);
    const baseUrl = getCanonicalAppOrigin(settings.domain);

    // Create payment transaction via adapter (fail-closed if production misconfigured)
    const payment = await createPaymentTransaction({
      invoiceNumber,
      accessToken,
      amountIdr: subtotalIdr,
      customerName,
      customerEmail,
      customerPhone,
      items: orderItemsData.map((oi, idx) => ({
        id: oi.packageId || `ITEM-${idx + 1}`,
        name: oi.packageName,
        price: oi.unitPriceIdr,
        quantity: oi.quantity,
      })),
      baseUrl,
      mode: settings.paymentMode,
    });

    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    const order = await db.order.create({
      data: {
        invoiceNumber,
        customerName,
        customerEmail: customerEmail.toLowerCase(),
        customerPhone,
        organization,
        notes,
        subtotalIdr,
        totalIdr: subtotalIdr,
        status: "PENDING",
        paymentProvider: payment.provider,
        paymentToken: payment.token,
        paymentUrl: payment.redirectUrl,
        paymentMetaJson: JSON.stringify(payment.raw ?? {}),
        expiresAt,
        items: {
          create: orderItemsData,
        },
      },
      include: {
        items: true,
      },
    });

    // Trigger automated INVOICE_CREATED email (non-blocking failure safe, logged to EmailLog)
    await sendOrderEmail("INVOICE_CREATED", {
      orderId: order.id,
      invoiceNumber: order.invoiceNumber,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      organization: order.organization,
      totalIdr: order.totalIdr,
      status: order.status,
      createdAt: order.createdAt,
      items: order.items,
      orderUrl: `${baseUrl}${orderPath}`,
      brandName: settings.brandName,
      domain: settings.domain,
      contactEmail: settings.contactEmail,
    });

    return NextResponse.json(
      {
        orderId: order.id,
        invoiceNumber: order.invoiceNumber,
        totalIdr: order.totalIdr,
        status: order.status,
        paymentProvider: order.paymentProvider,
        paymentUrl: order.paymentUrl,
        orderUrl: orderPath,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/payments/create error:", err);
    return NextResponse.json(
      {
        error: "Terjadi kesalahan saat membuat transaksi pembayaran. Silakan coba beberapa saat lagi.",
      },
      { status: 500 }
    );
  }
}
