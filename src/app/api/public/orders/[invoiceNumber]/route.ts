import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSiteSettings } from "@/lib/queries";
import {
  checkRateLimit,
  getClientIp,
  maskEmail,
  maskName,
  maskPhone,
  verifyOrderAccessToken,
} from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ invoiceNumber: string }> }
) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit("public-order-ip", ip, 30, 10 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan. Coba lagi nanti." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const { invoiceNumber } = await context.params;
    const token = req.nextUrl.searchParams.get("token");

    const [adminSession, order, settings] = await Promise.all([
      getAdminSession(),
      db.order.findUnique({
        where: { invoiceNumber },
        include: {
          items: true,
          emailLogs: {
            orderBy: { createdAt: "desc" },
            take: 10,
            select: {
              id: true,
              templateType: true,
              status: true,
              provider: true,
              createdAt: true,
            },
          },
        },
      }),
      getSiteSettings(),
    ]);

    if (!order) {
      return NextResponse.json({ error: "Invoice tidak ditemukan." }, { status: 404 });
    }

    const isAuthorized = Boolean(adminSession) || verifyOrderAccessToken(order.invoiceNumber, token);

    // Strip internal gateway token/metadata from ALL public responses
    const safeOrder = {
      id: order.id,
      invoiceNumber: order.invoiceNumber,
      customerName: isAuthorized ? order.customerName : maskName(order.customerName),
      customerEmail: isAuthorized ? order.customerEmail : maskEmail(order.customerEmail),
      customerPhone: isAuthorized ? order.customerPhone : maskPhone(order.customerPhone),
      organization: isAuthorized ? order.organization : "",
      notes: isAuthorized ? order.notes : "",
      totalIdr: order.totalIdr,
      status: order.status,
      paymentProvider: order.paymentProvider,
      paymentMethod: order.paymentMethod,
      paymentUrl: isAuthorized ? order.paymentUrl : null,
      createdAt: order.createdAt.toISOString(),
      paidAt: order.paidAt ? order.paidAt.toISOString() : null,
      items: order.items,
      emailLogs: isAuthorized
        ? order.emailLogs.map((l) => ({
            ...l,
            createdAt: l.createdAt.toISOString(),
          }))
        : [],
    };

    return NextResponse.json({
      order: safeOrder,
      authorized: isAuthorized,
      settings: {
        brandName: settings.brandName,
        domain: settings.domain,
        contactEmail: settings.contactEmail,
        whatsappNumber: settings.whatsappNumber,
        paymentMode: settings.paymentMode,
      },
    });
  } catch (err) {
    console.error("GET /api/public/orders/[invoiceNumber] error:", err);
    return NextResponse.json({ error: "Gagal mengambil detail pesanan." }, { status: 500 });
  }
}
