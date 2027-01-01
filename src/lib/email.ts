import nodemailer from "nodemailer";
import { Resend } from "resend";
import { db } from "./db";
import { formatDateId, formatRupiah } from "./utils";

export type EmailTemplateType =
  | "INVOICE_CREATED"
  | "PAYMENT_PAID"
  | "PAYMENT_EXPIRED"
  | "PAYMENT_FAILED";

interface OrderEmailContext {
  orderId: string;
  invoiceNumber: string;
  customerName: string;
  customerEmail: string;
  organization?: string;
  totalIdr: number;
  status: string;
  paymentMethod?: string | null;
  createdAt: Date;
  paidAt?: Date | null;
  items: Array<{
    productName: string;
    packageName: string;
    quantity: number;
    lineTotalIdr: number;
    isCustomQuote: boolean;
  }>;
  orderUrl: string;
  brandName?: string;
  domain?: string;
  contactEmail?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function buildEmailHtml(type: EmailTemplateType, ctx: OrderEmailContext): {
  subject: string;
  html: string;
} {
  const brand = ctx.brandName || "Educatech";
  const domain = ctx.domain || "educatech.my.id";
  const supportEmail = ctx.contactEmail || "halo@educatech.my.id";

  const copyMap: Record<
    EmailTemplateType,
    { badge: string; badgeBg: string; badgeColor: string; heading: string; lead: string; subject: string; cta: string }
  > = {
    INVOICE_CREATED: {
      badge: "INVOICE DIBUAT",
      badgeBg: "rgba(99,102,241,0.16)",
      badgeColor: "#A5B4FC",
      heading: `Pesanan ${ctx.invoiceNumber} Telah Tercatat`,
      lead:
        ctx.totalIdr > 0
          ? "Terima kasih telah memilih layanan kami. Silakan selesaikan pembayaran melalui tautan di bawah agar proses instalasi/serah terima dapat segera dijadwalkan."
          : "Permintaan penawaran / kustomisasi Anda telah kami terima. Tim kami akan meninjau kebutuhan Anda dan menghubungi melalui email atau WhatsApp.",
      subject: `[${brand}] Invoice ${ctx.invoiceNumber} Dibuat`,
      cta: ctx.totalIdr > 0 ? "Lanjutkan Pembayaran" : "Lihat Status Permintaan",
    },
    PAYMENT_PAID: {
      badge: "PEMBAYARAN BERHASIL",
      badgeBg: "rgba(6,182,212,0.16)",
      badgeColor: "#67E8F9",
      heading: `Pembayaran Lunas untuk ${ctx.invoiceNumber}`,
      lead: "Pembayaran Anda telah kami verifikasi. Langkah berikutnya adalah penjadwalan sesi onboarding, akses bundel/server, serta pengiriman dokumentasi.",
      subject: `[${brand}] Pembayaran Berhasil — ${ctx.invoiceNumber}`,
      cta: "Buka Bukti Pembayaran",
    },
    PAYMENT_EXPIRED: {
      badge: "PEMBAYARAN KEDALUWARSA",
      badgeBg: "rgba(245,158,11,0.16)",
      badgeColor: "#FCD34D",
      heading: `Batas Waktu Pembayaran ${ctx.invoiceNumber} Berakhir`,
      lead: "Batas waktu pembayaran invoice ini telah habis. Anda dapat membuat pesanan baru kapan saja atau menghubungi kami jika membutuhkan bantuan.",
      subject: `[${brand}] Invoice ${ctx.invoiceNumber} Kedaluwarsa`,
      cta: "Lihat Rincian Invoice",
    },
    PAYMENT_FAILED: {
      badge: "PEMBAYARAN GAGAL",
      badgeBg: "rgba(244,63,94,0.16)",
      badgeColor: "#FDA4AF",
      heading: `Pembayaran untuk ${ctx.invoiceNumber} Tidak Berhasil`,
      lead: "Transaksi Anda belum berhasil diproses oleh penyedia pembayaran. Silakan coba ulangi pembayaran atau hubungi kami untuk opsi alternatif.",
      subject: `[${brand}] Pembayaran Gagal — ${ctx.invoiceNumber}`,
      cta: "Coba Lagi",
    },
  };

  const meta = copyMap[type];

  const rowsHtml = ctx.items
    .map(
      (item) => `
      <tr>
        <td style="padding:12px 0;border-bottom:1px solid rgba(255,255,255,0.08);color:#F4F4F5;font-size:14px;">
          <div style="font-weight:600;">${escapeHtml(item.packageName)}</div>
          <div style="color:#A1A1AA;font-size:12px;margin-top:2px;">${escapeHtml(item.productName)} &times; ${item.quantity}</div>
        </td>
        <td style="padding:12px 0;border-bottom:1px solid rgba(255,255,255,0.08);color:#E4E4E7;font-family:'JetBrains Mono',monospace;font-size:13px;text-align:right;white-space:nowrap;">
          ${item.isCustomQuote ? "Penawaran Khusus" : escapeHtml(formatRupiah(item.lineTotalIdr))}
        </td>
      </tr>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${escapeHtml(meta.subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#09090B;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#F4F4F5;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#09090B;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background-color:#111114;border:1px solid rgba(255,255,255,0.09);border-radius:16px;overflow:hidden;">
          <tr>
            <td style="height:4px;background:linear-gradient(90deg,#6366F1,#8B5CF6,#06B6D4);"></td>
          </tr>
          <tr>
            <td style="padding:28px 32px 8px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="font-size:18px;font-weight:700;color:#FFFFFF;letter-spacing:-0.02em;">
                    ${escapeHtml(brand)} <span style="color:#6366F1;">.</span>
                  </td>
                  <td align="right">
                    <span style="display:inline-block;padding:5px 10px;border-radius:999px;background:${meta.badgeBg};color:${meta.badgeColor};font-size:11px;font-weight:600;letter-spacing:0.04em;">
                      ${meta.badge}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px 8px 32px;">
              <h1 style="margin:0 0 12px 0;font-size:22px;line-height:1.3;color:#FFFFFF;letter-spacing:-0.02em;">
                ${escapeHtml(meta.heading)}
              </h1>
              <p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#A1A1AA;">
                Halo <strong style="color:#F4F4F5;">${escapeHtml(ctx.customerName)}</strong>, ${escapeHtml(meta.lead)}
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#09090B;border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:14px 18px;margin-bottom:20px;">
                <tr>
                  <td style="font-size:12px;color:#71717A;padding:4px 0;">Nomor Invoice</td>
                  <td align="right" style="font-family:'JetBrains Mono',monospace;font-size:13px;color:#E4E4E7;padding:4px 0;">${escapeHtml(ctx.invoiceNumber)}</td>
                </tr>
                <tr>
                  <td style="font-size:12px;color:#71717A;padding:4px 0;">Tanggal</td>
                  <td align="right" style="font-size:13px;color:#E4E4E7;padding:4px 0;">${escapeHtml(formatDateId(ctx.paidAt || ctx.createdAt, true))}</td>
                </tr>
                ${
                  ctx.organization
                    ? `<tr><td style="font-size:12px;color:#71717A;padding:4px 0;">Instansi</td><td align="right" style="font-size:13px;color:#E4E4E7;padding:4px 0;">${escapeHtml(ctx.organization)}</td></tr>`
                    : ""
                }
                ${
                  ctx.paymentMethod
                    ? `<tr><td style="font-size:12px;color:#71717A;padding:4px 0;">Metode</td><td align="right" style="font-size:13px;color:#E4E4E7;padding:4px 0;">${escapeHtml(ctx.paymentMethod)}</td></tr>`
                    : ""
                }
              </table>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                ${rowsHtml}
                <tr>
                  <td style="padding:16px 0 8px 0;font-size:14px;font-weight:600;color:#FFFFFF;">Total Tagihan</td>
                  <td align="right" style="padding:16px 0 8px 0;font-family:'JetBrains Mono',monospace;font-size:18px;font-weight:700;color:#A5B4FC;">
                    ${ctx.totalIdr > 0 ? escapeHtml(formatRupiah(ctx.totalIdr)) : "Menunggu Penawaran"}
                  </td>
                </tr>
              </table>
              <div style="margin:28px 0 12px 0;">
                <a href="${escapeHtml(ctx.orderUrl)}" style="display:inline-block;padding:12px 24px;border-radius:10px;background:linear-gradient(135deg,#6366F1,#8B5CF6);color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;">
                  ${escapeHtml(meta.cta)}
                </a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px 26px 32px;border-top:1px solid rgba(255,255,255,0.06);font-size:12px;color:#71717A;line-height:1.5;">
              Email ini dikirim otomatis oleh sistem ${escapeHtml(domain)}. Butuh bantuan? Balas ke
              <a href="mailto:${escapeHtml(supportEmail)}" style="color:#67E8F9;text-decoration:none;">${escapeHtml(supportEmail)}</a>.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject: meta.subject, html };
}

export async function sendOrderEmail(type: EmailTemplateType, ctx: OrderEmailContext) {
  const fromAddress = process.env.EMAIL_FROM || `Educatech <no-reply@${ctx.domain || "educatech.my.id"}>`;
  const replyTo = process.env.EMAIL_REPLY_TO || ctx.contactEmail || undefined;
  const { subject, html } = buildEmailHtml(type, ctx);

  let provider: "resend" | "smtp" | "console" = "console";
  let status: "SENT" | "FAILED" | "PREVIEW" = "PREVIEW";
  let errorMessage: string | null = null;

  try {
    if (process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim().length > 5) {
      provider = "resend";
      const resend = new Resend(process.env.RESEND_API_KEY.trim());
      const res = await resend.emails.send({
        from: fromAddress,
        to: [ctx.customerEmail],
        replyTo,
        subject,
        html,
      });
      if (res.error) {
        status = "FAILED";
        errorMessage = res.error.message;
      } else {
        status = "SENT";
      }
    } else if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      provider = "smtp";
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === "true",
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
      await transporter.sendMail({
        from: fromAddress,
        to: ctx.customerEmail,
        replyTo,
        subject,
        html,
      });
      status = "SENT";
    } else {
      provider = "console";
      status = "PREVIEW";
      console.info(
        `[EMAIL PREVIEW] ${type} -> ${ctx.customerEmail} | ${subject} | URL: ${ctx.orderUrl}`
      );
    }
  } catch (err) {
    status = "FAILED";
    errorMessage = err instanceof Error ? err.message : "Gagal mengirim email";
    console.error(`[EMAIL ERROR] (${provider})`, errorMessage);
  }

  const log = await db.emailLog.create({
    data: {
      orderId: ctx.orderId,
      invoiceNumber: ctx.invoiceNumber,
      templateType: type,
      recipient: ctx.customerEmail,
      subject,
      provider,
      status,
      errorMessage,
    },
  });

  return log;
}
