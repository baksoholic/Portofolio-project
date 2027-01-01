import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sendOrderEmail } from "@/lib/email";
import { createPaymentTransaction } from "@/lib/payments";
import { getSiteSettings } from "@/lib/queries";
import { generateInvoiceNumber } from "@/lib/utils";
import { checkoutSchema } from "@/lib/validators";

export async function POST(req: NextRequest) {
  try {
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

    // Generate unique invoice number
    let invoiceNumber = generateInvoiceNumber();
    for (let attempt = 0; attempt < 5; attempt++) {
      const existing = await db.order.findUnique({ where: { invoiceNumber } });
      if (!existing) break;
      invoiceNumber = generateInvoiceNumber();
    }

    const originHeader =
      req.headers.get("origin") ||
      process.env.NEXT_PUBLIC_APP_URL ||
      `https://${settings.domain}`;
    const baseUrl = originHeader.replace(/\/$/, "");

    // Create payment transaction via adapter
    const payment = await createPaymentTransaction({
      invoiceNumber,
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
      orderUrl: `${baseUrl}/order/${encodeURIComponent(order.invoiceNumber)}`,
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
        paymentToken: order.paymentToken,
        paymentUrl: order.paymentUrl,
        orderUrl: `/order/${encodeURIComponent(order.invoiceNumber)}`,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/payments/create error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat membuat transaksi pembayaran.",
      },
      { status: 500 }
    );
  }
}
