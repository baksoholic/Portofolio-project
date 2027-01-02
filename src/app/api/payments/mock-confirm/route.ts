import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { sendOrderEmail, type EmailTemplateType } from "@/lib/email";
import { getSiteSettings } from "@/lib/queries";
import {
  buildOrderPath,
  checkRateLimit,
  createOrderAccessToken,
  getCanonicalAppOrigin,
  getClientIp,
  verifyOrderAccessToken,
} from "@/lib/security";

const mockConfirmSchema = z.object({
  invoiceNumber: z.string().min(1).max(60),
  token: z.string().max(128).optional(),
  action: z.enum(["PAID", "EXPIRED", "FAILED"]),
  paymentMethod: z.string().trim().max(60).optional().default("QRIS Sandbox (Mock)"),
});

/**
 * Sandbox payment simulator — ONLY active when:
 * 1) Site setting paymentMode is "mock", env PAYMENT_MODE !== "production", and order provider is "mock"
 * 2) Caller holds either an Admin session OR the signed HMAC order access token
 * 3) Paid orders can never be downgraded back to FAILED/EXPIRED
 */
export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit("mock-confirm-ip", ip, 10, 10 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan simulasi. Coba lagi nanti." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = mockConfirmSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Permintaan simulasi tidak valid." }, { status: 400 });
    }

    if (process.env.PAYMENT_MODE === "production") {
      return NextResponse.json(
        { error: "Simulasi pembayaran dinonaktifkan pada mode produksi." },
        { status: 403 }
      );
    }

    const [settings, adminSession, order] = await Promise.all([
      getSiteSettings(),
      getAdminSession(),
      db.order.findUnique({
        where: { invoiceNumber: parsed.data.invoiceNumber },
        include: { items: true },
      }),
    ]);

    if (!order) {
      return NextResponse.json({ error: "Invoice tidak ditemukan." }, { status: 404 });
    }

    if (settings.paymentMode !== "mock" || order.paymentProvider !== "mock") {
      return NextResponse.json(
        { error: "Simulasi pembayaran dinonaktifkan pada mode produksi." },
        { status: 403 }
      );
    }

    const hasValidToken = verifyOrderAccessToken(order.invoiceNumber, parsed.data.token);
    if (!adminSession && !hasValidToken) {
      return NextResponse.json(
        { error: "Token akses invoice tidak valid atau Anda tidak berwenang." },
        { status: 403 }
      );
    }

    // Never allow downgrading a PAID order
    if (order.status === "PAID" && parsed.data.action !== "PAID") {
      return NextResponse.json(
        { error: "Pesanan yang sudah lunas tidak dapat diubah menjadi gagal atau kedaluwarsa." },
        { status: 409 }
      );
    }

    // Idempotent check
    if (order.status === parsed.data.action) {
      return NextResponse.json({ ok: true, idempotent: true, status: order.status });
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

    const baseUrl = getCanonicalAppOrigin(settings.domain);
    const accessToken = createOrderAccessToken(updated.invoiceNumber);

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
      orderUrl: `${baseUrl}${buildOrderPath(updated.invoiceNumber, accessToken)}`,
      brandName: settings.brandName,
      domain: settings.domain,
      contactEmail: settings.contactEmail,
    });

    return NextResponse.json({ ok: true, status: updated.status });
  } catch (err) {
    console.error("POST /api/payments/mock-confirm error:", err);
    return NextResponse.json({ error: "Gagal memproses simulasi pembayaran." }, { status: 500 });
  }
}
