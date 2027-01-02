import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { sendOrderEmail, type EmailTemplateType } from "@/lib/email";
import { getSiteSettings } from "@/lib/queries";
import { buildOrderPath, createOrderAccessToken, getCanonicalAppOrigin } from "@/lib/security";
import { resendEmailSchema } from "@/lib/validators";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const parsed = resendEmailSchema.safeParse(body);

    const order = await db.order.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!order) {
      return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
    }

    const templateMap: Record<string, EmailTemplateType> = {
      PENDING: "INVOICE_CREATED",
      PAID: "PAYMENT_PAID",
      EXPIRED: "PAYMENT_EXPIRED",
      FAILED: "PAYMENT_FAILED",
    };

    const template =
      (parsed.success && parsed.data.templateType) || templateMap[order.status] || "INVOICE_CREATED";

    const settings = await getSiteSettings();
    const baseUrl = getCanonicalAppOrigin(settings.domain);
    const accessToken = createOrderAccessToken(order.invoiceNumber);

    const emailLog = await sendOrderEmail(template, {
      orderId: order.id,
      invoiceNumber: order.invoiceNumber,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      organization: order.organization,
      totalIdr: order.totalIdr,
      status: order.status,
      paymentMethod: order.paymentMethod,
      createdAt: order.createdAt,
      paidAt: order.paidAt,
      items: order.items,
      orderUrl: `${baseUrl}${buildOrderPath(order.invoiceNumber, accessToken)}`,
      brandName: settings.brandName,
      domain: settings.domain,
      contactEmail: settings.contactEmail,
    });

    return NextResponse.json({ ok: true, emailLog });
  } catch (err) {
    console.error("POST /api/admin/orders/[id]/resend-email error:", err);
    return NextResponse.json({ error: "Gagal mengirim ulang email." }, { status: 500 });
  }
}
