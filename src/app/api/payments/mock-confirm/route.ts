import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { sendOrderEmail, type EmailTemplateType } from "@/lib/email";
import { getSiteSettings } from "@/lib/queries";

const mockConfirmSchema = z.object({
  invoiceNumber: z.string().min(1),
  action: z.enum(["PAID", "EXPIRED", "FAILED"]),
  paymentMethod: z.string().trim().max(60).optional().default("QRIS Sandbox (Mock)"),
});

/**
 * Sandbox payment simulator — ONLY active when the order provider is "mock"
 * and site setting paymentMode is "mock". Disabled in production gateway mode.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = mockConfirmSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Permintaan simulasi tidak valid." }, { status: 400 });
    }

    const settings = await getSiteSettings();
    const order = await db.order.findUnique({
      where: { invoiceNumber: parsed.data.invoiceNumber },
      include: { items: true },
    });

    if (!order) {
      return NextResponse.json({ error: "Invoice tidak ditemukan." }, { status: 404 });
    }

    if (settings.paymentMode !== "mock" || order.paymentProvider !== "mock") {
      return NextResponse.json(
        { error: "Simulasi pembayaran dinonaktifkan pada mode produksi." },
        { status: 403 }
      );
    }

    // Idempotent check
    if (order.status === parsed.data.action) {
      return NextResponse.json({ ok: true, idempotent: true, order });
    }

    const updated = await db.order.update({
      where: { id: order.id },
      data: {
        status: parsed.data.action,
        paymentMethod: parsed.data.paymentMethod,
        paidAt: parsed.data.action === "PAID" ? new Date() : order.paidAt,
        paymentMetaJson: JSON.stringify({
          simulated: true,
          action: parsed.data.action,
          updatedAt: new Date().toISOString(),
        }),
      },
      include: { items: true },
    });

    const templateMap: Record<"PAID" | "EXPIRED" | "FAILED", EmailTemplateType> = {
      PAID: "PAYMENT_PAID",
      EXPIRED: "PAYMENT_EXPIRED",
      FAILED: "PAYMENT_FAILED",
    };

    const originHeader =
      req.headers.get("origin") ||
      process.env.NEXT_PUBLIC_APP_URL ||
      `https://${settings.domain}`;
    const baseUrl = originHeader.replace(/\/$/, "");

    await sendOrderEmail(templateMap[parsed.data.action], {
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

    return NextResponse.json({ ok: true, order: updated });
  } catch (err) {
    console.error("POST /api/payments/mock-confirm error:", err);
    return NextResponse.json({ error: "Gagal memproses simulasi pembayaran." }, { status: 500 });
  }
}
