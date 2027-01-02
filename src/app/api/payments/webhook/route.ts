import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { sendOrderEmail, type EmailTemplateType } from "@/lib/email";
import { mapMidtransStatus, verifyMidtransSignature } from "@/lib/payments";
import { getSiteSettings } from "@/lib/queries";
import {
  buildOrderPath,
  createOrderAccessToken,
  getCanonicalAppOrigin,
} from "@/lib/security";

const midtransWebhookSchema = z.object({
  order_id: z.string().min(1).max(60),
  status_code: z.string().min(1).max(10),
  gross_amount: z.string().min(1).max(30),
  signature_key: z.string().min(1).max(200),
  transaction_status: z.string().min(1).max(40),
  fraud_status: z.string().max(40).optional(),
  payment_type: z.string().max(60).optional(),
  transaction_id: z.string().max(100).optional(),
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

    if (order.paymentProvider !== "midtrans" || order.totalIdr <= 0) {
      return NextResponse.json(
        { error: "Provider pembayaran pesanan tidak cocok." },
        { status: 400 }
      );
    }

    // Validate amount parity strictly
    const grossParsed = Number(payload.gross_amount);
    if (!Number.isFinite(grossParsed) || Math.round(grossParsed) !== order.totalIdr) {
      return NextResponse.json({ error: "Nominal pembayaran tidak sesuai." }, { status: 400 });
    }

    const nextStatus = mapMidtransStatus(payload.transaction_status, payload.fraud_status);

    // Idempotency & monotonicity guards: never downgrade PAID, never flip EXPIRED -> FAILED
    if (
      order.status === nextStatus ||
      order.status === "PAID" ||
      (order.status === "EXPIRED" && nextStatus === "FAILED")
    ) {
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
      const baseUrl = getCanonicalAppOrigin(settings.domain);
      const accessToken = createOrderAccessToken(updated.invoiceNumber);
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
        orderUrl: `${baseUrl}${buildOrderPath(updated.invoiceNumber, accessToken)}`,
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
