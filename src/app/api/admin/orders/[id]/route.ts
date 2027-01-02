import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { sendOrderEmail, type EmailTemplateType } from "@/lib/email";
import { getSiteSettings } from "@/lib/queries";
import { buildOrderPath, createOrderAccessToken, getCanonicalAppOrigin } from "@/lib/security";
import { orderStatusUpdateSchema } from "@/lib/validators";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = orderStatusUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Payload perubahan status tidak valid." }, { status: 400 });
    }

    const updated = await db.order.update({
      where: { id },
      data: {
        status: parsed.data.status,
        ...(parsed.data.paymentMethod ? { paymentMethod: parsed.data.paymentMethod } : {}),
        ...(parsed.data.status === "PAID" ? { paidAt: new Date() } : {}),
      },
      include: { items: true, emailLogs: { orderBy: { createdAt: "desc" }, take: 5 } },
    });

    if (parsed.data.resendEmail) {
      const settings = await getSiteSettings();
      const baseUrl = getCanonicalAppOrigin(settings.domain);
      const accessToken = createOrderAccessToken(updated.invoiceNumber);
      const templateMap: Record<string, EmailTemplateType> = {
        PENDING: "INVOICE_CREATED",
        PAID: "PAYMENT_PAID",
        EXPIRED: "PAYMENT_EXPIRED",
        FAILED: "PAYMENT_FAILED",
      };
      await sendOrderEmail(templateMap[updated.status] || "INVOICE_CREATED", {
        orderId: updated.id,
        invoiceNumber: updated.invoiceNumber,
        customerName: updated.customerName,
        customerEmail: updated.customerEmail,
        organization: updated.organization,
        totalIdr: updated.totalIdr,
        status: updated.status,
        paymentMethod: updated.paymentMethod,
        createdAt: updated.createdAt,
        paidAt: updated.paidAt,
        items: updated.items,
        orderUrl: `${baseUrl}${buildOrderPath(updated.invoiceNumber, accessToken)}`,
        brandName: settings.brandName,
        domain: settings.domain,
        contactEmail: settings.contactEmail,
      });
    }

    return NextResponse.json({ order: updated });
  } catch (err) {
    console.error("PATCH /api/admin/orders/[id] error:", err);
    return NextResponse.json({ error: "Gagal memperbarui status pesanan." }, { status: 400 });
  }
}
