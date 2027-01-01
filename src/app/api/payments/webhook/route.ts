import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { sendOrderEmail, type EmailTemplateType } from "@/lib/email";
import { mapMidtransStatus, verifyMidtransSignature } from "@/lib/payments";
import { getSiteSettings } from "@/lib/queries";

const midtransWebhookSchema = z.object({
  order_id: z.string().min(1),
  status_code: z.string().min(1),
  gross_amount: z.string().min(1),
  signature_key: z.string().min(1),
  transaction_status: z.string().min(1),
  fraud_status: z.string().optional(),
  payment_type: z.string().optional(),
  transaction_id: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = midtransWebhookSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Payload webhook tidak valid." }, { status: 400 });
    }

    const payload = parsed.data;
    const isSignatureValid = verifyMidtransSignature({
      orderId: payload.order_id,
      statusCode: payload.status_code,
      grossAmount: payload.gross_amount,
      signatureKey: payload.signature_key,
    });

    if (!isSignatureValid) {
      return NextResponse.json({ error: "Signature key tidak valid." }, { status: 403 });
    }

    const order = await db.order.findUnique({
      where: { invoiceNumber: payload.order_id },
      include: { items: true },
    });

    if (!order) {
      return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
    }

    // Validate amount parity to avoid partial-amount spoofing
    const grossRounded = Math.round(Number(payload.gross_amount));
    if (order.totalIdr > 0 && grossRounded !== order.totalIdr) {
      return NextResponse.json({ error: "Nominal pembayaran tidak sesuai." }, { status: 400 });
    }

    const nextStatus = mapMidtransStatus(payload.transaction_status, payload.fraud_status);

    // Idempotency guard: if status already matches (or already PAID), acknowledge safely without duplicate email
    if (order.status === nextStatus || order.status === "PAID") {
      return NextResponse.json({
        ok: true,
        idempotent: true,
        status: order.status,
      });
    }

    const updated = await db.order.update({
      where: { id: order.id },
      data: {
        status: nextStatus,
        paymentMethod: payload.payment_type || order.paymentMethod,
        paidAt: nextStatus === "PAID" ? new Date() : order.paidAt,
        paymentMetaJson: JSON.stringify(payload),
      },
      include: { items: true },
    });

    const templateMap: Partial<Record<typeof nextStatus, EmailTemplateType>> = {
      PAID: "PAYMENT_PAID",
      EXPIRED: "PAYMENT_EXPIRED",
      FAILED: "PAYMENT_FAILED",
    };

    const template = templateMap[nextStatus];
    if (template) {
      const settings = await getSiteSettings();
      const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || `https://${settings.domain}`).replace(/\/$/, "");
      await sendOrderEmail(template, {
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
        orderUrl: `${baseUrl}/order/${encodeURIComponent(updated.invoiceNumber)}`,
        brandName: settings.brandName,
        domain: settings.domain,
        contactEmail: settings.contactEmail,
      });
    }

    return NextResponse.json({ ok: true, status: updated.status });
  } catch (err) {
    console.error("POST /api/payments/webhook error:", err);
    return NextResponse.json({ error: "Kesalahan pemrosesan webhook." }, { status: 500 });
  }
}
