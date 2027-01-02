import nodemailer from "nodemailer";
import { Resend } from "resend";
import { decryptSecret, normalizeGmailAppPassword } from "./crypto";
import { db } from "./db";
import { formatDateId, formatRupiah } from "./utils";

export type EmailTemplateType =
  | "INVOICE_CREATED"
  | "PAYMENT_PAID"
  | "PAYMENT_EXPIRED"
  | "PAYMENT_FAILED";

export type AllEmailTemplateType = EmailTemplateType | "DEMO_ACCESS" | "SMTP_TEST";

export interface SmtpRuntimeConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromName: string;
  fromEmail: string;
}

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

export interface DemoAccessEmailContext {
  recipientName: string;
  recipientEmail: string;
  organization: string;
  productName: string;
  productSlug: string;
  demoUrl: string;
  requiresLogin: boolean;
  demoEmail: string;
  demoPassword: string;
  demoNotes: string;
  brandName?: string;
  domain?: string;
  contactEmail?: string;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function sanitizeHeader(text: string): string {
  return text.replace(/[\r\n"]/g, " ").trim();
}

export function explainSmtpError(err: unknown): string {
  const raw = err instanceof Error ? err.message : "Gagal terhubung ke server SMTP.";
  const upper = raw.toUpperCase();
  if (upper.includes("535") || upper.includes("INVALID LOGIN") || upper.includes("BADCREDENTIALS") || upper.includes("EAUTH")) {
    return "Autentikasi SMTP gagal (535). Untuk Gmail, aktifkan Verifikasi 2 Langkah lalu gunakan App Password 16 karakter — bukan password akun Gmail biasa.";
  }
  if (upper.includes("ECONNECTION") || upper.includes("ECONNREFUSED") || upper.includes("ENOTFOUND")) {
    return `Tidak dapat terhubung ke host SMTP (${raw}). Pastikan host (smtp.gmail.com) dan port (587 atau 465) benar serta firewall server mengizinkan koneksi keluar.`;
  }
  if (upper.includes("ETIMEDOUT") || upper.includes("TIMED OUT")) {
    return "Koneksi SMTP timeout. Coba ganti port antara 587 (STARTTLS, SSL off) dan 465 (SSL on).";
  }
  if (upper.includes("WRONG VERSION NUMBER") || upper.includes("SSL")) {
    return "Mismatch SSL/TLS. Gunakan SSL aktif untuk port 465, atau nonaktifkan SSL (STARTTLS) untuk port 587.";
  }
  return raw;
}

type ResolvedTransport =
  | { kind: "smtp"; config: SmtpRuntimeConfig; source: "db" | "env" }
  | { kind: "resend"; apiKey: string; fromAddress: string }
  | { kind: "console"; fromAddress: string };

async function resolveEmailTransport(domainFallback = "educatech.my.id"): Promise<ResolvedTransport> {
  const row = await db.siteSetting.findUnique({ where: { id: "default" } });
  const domain = row?.domain || domainFallback;
  const brand = sanitizeHeader(row?.brandName || "Educatech");

  // 1. Prioritize Gmail / custom SMTP configured in Admin Master Settings
  if (row?.smtpEnabled) {
    const host = row.smtpHost.trim();
    const user = row.smtpUser.trim();
    const decryptedPass = decryptSecret(row.smtpPassEnc);
    const pass = normalizeGmailAppPassword(host, decryptedPass);
    if (host && user && pass) {
      return {
        kind: "smtp",
        source: "db",
        config: {
          host,
          port: row.smtpPort || 587,
          secure: row.smtpSecure || row.smtpPort === 465,
          user,
          pass,
          fromName: sanitizeHeader(row.smtpFromName || brand),
          fromEmail: (row.smtpFromEmail || user).trim(),
        },
      };
    }
  }

  // 2. Fallback to .env SMTP configuration
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    const host = process.env.SMTP_HOST.trim();
    const port = Number(process.env.SMTP_PORT || 587);
    const user = process.env.SMTP_USER.trim();
    const pass = normalizeGmailAppPassword(host, process.env.SMTP_PASS);
    const envFrom = process.env.EMAIL_FROM || "";
    const emailMatch = envFrom.match(/<([^>]+)>/);
    const fromEmail = emailMatch ? emailMatch[1].trim() : envFrom.includes("@") ? envFrom.trim() : user;
    return {
      kind: "smtp",
      source: "env",
      config: {
        host,
        port,
        secure: process.env.SMTP_SECURE === "true" || port === 465,
        user,
        pass,
        fromName: brand,
        fromEmail,
      },
    };
  }

  // 3. Fallback to Resend API if configured
  if (process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim().length > 5) {
    return {
      kind: "resend",
      apiKey: process.env.RESEND_API_KEY.trim(),
      fromAddress: process.env.EMAIL_FROM || `${brand} <no-reply@${domain}>`,
    };
  }

  // 4. Console preview fallback (dev / unconfigured)
  return {
    kind: "console",
    fromAddress: process.env.EMAIL_FROM || `${brand} <no-reply@${domain}>`,
  };
}

function createSmtpTransporter(cfg: SmtpRuntimeConfig) {
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
    connectionTimeout: 12000,
    greetingTimeout: 12000,
    socketTimeout: 15000,
  });
}

async function dispatchEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  domainFallback?: string;
}): Promise<{
  provider: "resend" | "smtp" | "console";
  status: "SENT" | "FAILED" | "PREVIEW";
  errorMessage: string | null;
}> {
  const transport = await resolveEmailTransport(params.domainFallback);
  const safeSubject = sanitizeHeader(params.subject);
  const safeTo = sanitizeHeader(params.to);
  const safeReplyTo = params.replyTo ? sanitizeHeader(params.replyTo) : undefined;

  if (transport.kind === "smtp") {
    try {
      const transporter = createSmtpTransporter(transport.config);
      const fromHeader = `"${sanitizeHeader(transport.config.fromName)}" <${sanitizeHeader(transport.config.fromEmail)}>`;
      await transporter.sendMail({
        from: fromHeader,
        to: safeTo,
        replyTo: safeReplyTo,
        subject: safeSubject,
        html: params.html,
        text: params.text,
      });
      return { provider: "smtp", status: "SENT", errorMessage: null };
    } catch (err) {
      const msg = explainSmtpError(err);
      console.error(`[EMAIL ERROR] (smtp:${transport.source})`, msg);
      return { provider: "smtp", status: "FAILED", errorMessage: msg };
    }
  }

  if (transport.kind === "resend") {
    try {
      const resend = new Resend(transport.apiKey);
      const res = await resend.emails.send({
        from: transport.fromAddress,
        to: [safeTo],
        replyTo: safeReplyTo,
        subject: safeSubject,
        html: params.html,
        text: params.text,
      });
      if (res.error) {
        return { provider: "resend", status: "FAILED", errorMessage: res.error.message };
      }
      return { provider: "resend", status: "SENT", errorMessage: null };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal mengirim melalui Resend";
      console.error("[EMAIL ERROR] (resend)", msg);
      return { provider: "resend", status: "FAILED", errorMessage: msg };
    }
  }

  console.info(`[EMAIL PREVIEW] -> ${safeTo} | ${safeSubject}`);
  return { provider: "console", status: "PREVIEW", errorMessage: null };
}

function wrapEmailLayout(params: {
  brand: string;
  domain: string;
  supportEmail: string;
  badge: string;
  badgeBg: string;
  badgeColor: string;
  title: string;
  innerHtml: string;
}): string {
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${escapeHtml(params.title)}</title>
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
                    ${escapeHtml(params.brand)} <span style="color:#6366F1;">.</span>
                  </td>
                  <td align="right">
                    <span style="display:inline-block;padding:5px 10px;border-radius:999px;background:${params.badgeBg};color:${params.badgeColor};font-size:11px;font-weight:600;letter-spacing:0.04em;">
                      ${escapeHtml(params.badge)}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px 8px 32px;">
              ${params.innerHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px 26px 32px;border-top:1px solid rgba(255,255,255,0.06);font-size:12px;color:#71717A;line-height:1.5;">
              Email ini dikirim otomatis oleh sistem ${escapeHtml(params.domain)}. Butuh bantuan? Balas ke
              <a href="mailto:${escapeHtml(params.supportEmail)}" style="color:#67E8F9;text-decoration:none;">${escapeHtml(params.supportEmail)}</a>.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildOrderEmailHtml(type: EmailTemplateType, ctx: OrderEmailContext): {
  subject: string;
  html: string;
  text: string;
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

  const innerHtml = `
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
    </div>`;

  const html = wrapEmailLayout({
    brand,
    domain,
    supportEmail,
    badge: meta.badge,
    badgeBg: meta.badgeBg,
    badgeColor: meta.badgeColor,
    title: meta.subject,
    innerHtml,
  });

  const text = [
    `${meta.heading}`,
    `Halo ${ctx.customerName},`,
    meta.lead,
    `Invoice: ${ctx.invoiceNumber}`,
    `Total: ${ctx.totalIdr > 0 ? formatRupiah(ctx.totalIdr) : "Menunggu Penawaran"}`,
    `Tautan: ${ctx.orderUrl}`,
  ].join("\n\n");

  return { subject: meta.subject, html, text };
}

export async function sendOrderEmail(type: EmailTemplateType, ctx: OrderEmailContext) {
  const { subject, html, text } = buildOrderEmailHtml(type, ctx);
  const result = await dispatchEmail({
    to: ctx.customerEmail,
    subject,
    html,
    text,
    replyTo: process.env.EMAIL_REPLY_TO || ctx.contactEmail || undefined,
    domainFallback: ctx.domain,
  });

  return db.emailLog.create({
    data: {
      orderId: ctx.orderId,
      invoiceNumber: ctx.invoiceNumber,
      templateType: type,
      recipient: ctx.customerEmail,
      subject,
      provider: result.provider,
      status: result.status,
      errorMessage: result.errorMessage,
    },
  });
}

export async function sendDemoAccessEmail(ctx: DemoAccessEmailContext) {
  const brand = ctx.brandName || "Educatech";
  const domain = ctx.domain || "educatech.my.id";
  const supportEmail = ctx.contactEmail || "halo@educatech.my.id";
  const subject = `[${brand}] Akses & Password Live Demo: ${ctx.productName}`;

  const credentialsBlock = ctx.requiresLogin
    ? `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#09090B;border:1px solid rgba(99,102,241,0.35);border-radius:12px;padding:16px 20px;margin:18px 0;">
      <tr>
        <td colspan="2" style="font-size:11px;font-weight:700;letter-spacing:0.06em;color:#A5B4FC;text-transform:uppercase;padding-bottom:10px;">
          Kredensial Login Demo
        </td>
      </tr>
      <tr>
        <td style="font-size:12px;color:#71717A;padding:6px 0;width:120px;">URL Demo</td>
        <td style="font-family:'JetBrains Mono',monospace;font-size:12px;color:#67E8F9;padding:6px 0;word-break:break-all;">
          <a href="${escapeHtml(ctx.demoUrl)}" style="color:#67E8F9;text-decoration:none;">${escapeHtml(ctx.demoUrl)}</a>
        </td>
      </tr>
      <tr>
        <td style="font-size:12px;color:#71717A;padding:6px 0;">Email Login</td>
        <td style="font-family:'JetBrains Mono',monospace;font-size:13px;color:#F4F4F5;padding:6px 0;font-weight:600;">
          ${escapeHtml(ctx.demoEmail)}
        </td>
      </tr>
      <tr>
        <td style="font-size:12px;color:#71717A;padding:6px 0;">Password</td>
        <td style="font-family:'JetBrains Mono',monospace;font-size:14px;color:#A5B4FC;padding:6px 0;font-weight:700;">
          ${escapeHtml(ctx.demoPassword)}
        </td>
      </tr>
    </table>`
    : `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#09090B;border:1px solid rgba(6,182,212,0.35);border-radius:12px;padding:16px 20px;margin:18px 0;">
      <tr>
        <td style="font-size:13px;color:#67E8F9;font-weight:600;">
          Tidak diperlukan login untuk demo ini.
        </td>
      </tr>
      <tr>
        <td style="font-size:12px;color:#A1A1AA;padding-top:6px;">
          Anda dapat langsung mengeksplorasi seluruh fitur sandbox melalui tombol di bawah.
        </td>
      </tr>
    </table>`;

  const innerHtml = `
    <h1 style="margin:0 0 12px 0;font-size:22px;line-height:1.3;color:#FFFFFF;letter-spacing:-0.02em;">
      Akses Live Demo Siap Digunakan
    </h1>
    <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#A1A1AA;">
      Halo <strong style="color:#F4F4F5;">${escapeHtml(ctx.recipientName)}</strong> (${escapeHtml(ctx.organization)}),
      terima kasih telah tertarik mencoba <strong style="color:#F4F4F5;">${escapeHtml(ctx.productName)}</strong>.
    </p>
    ${credentialsBlock}
    ${
      ctx.demoNotes
        ? `<p style="margin:0 0 18px 0;font-size:13px;line-height:1.6;color:#D4D4D8;">${escapeHtml(ctx.demoNotes)}</p>`
        : ""
    }
    <div style="margin:24px 0 18px 0;">
      <a href="${escapeHtml(ctx.demoUrl)}" style="display:inline-block;padding:12px 24px;border-radius:10px;background:linear-gradient(135deg,#6366F1,#8B5CF6);color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;">
        Buka Live Demo Sekarang
      </a>
    </div>
    <p style="margin:16px 0 8px 0;padding:12px 14px;border-radius:10px;background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.22);font-size:12px;line-height:1.5;color:#FCD34D;">
      Catatan keamanan: Lingkungan demo menggunakan data dummy terisolasi. Mohon jangan mengunggah data asli, dokumen rahasia, atau informasi pribadi sensitif selama pengujian.
    </p>`;

  const html = wrapEmailLayout({
    brand,
    domain,
    supportEmail,
    badge: "AKSES DEMO",
    badgeBg: "rgba(6,182,212,0.16)",
    badgeColor: "#67E8F9",
    title: subject,
    innerHtml,
  });

  const textLines = [
    `Halo ${ctx.recipientName} (${ctx.organization}),`,
    `Terima kasih telah meminta akses live demo ${ctx.productName}.`,
    `URL Demo: ${ctx.demoUrl}`,
  ];
  if (ctx.requiresLogin) {
    textLines.push(`Email Login: ${ctx.demoEmail}`);
    textLines.push(`Password: ${ctx.demoPassword}`);
  } else {
    textLines.push("Demo ini tidak memerlukan login — buka tautan di atas langsung.");
  }
  if (ctx.demoNotes) textLines.push(ctx.demoNotes);
  textLines.push("Catatan: gunakan data dummy saja selama mencoba demo.");
  const text = textLines.join("\n\n");

  const result = await dispatchEmail({
    to: ctx.recipientEmail,
    subject,
    html,
    text,
    replyTo: process.env.EMAIL_REPLY_TO || supportEmail,
    domainFallback: domain,
  });

  const log = await db.emailLog.create({
    data: {
      invoiceNumber: `DEMO-${ctx.productSlug.toUpperCase()}`,
      templateType: "DEMO_ACCESS",
      recipient: ctx.recipientEmail,
      subject,
      provider: result.provider,
      status: result.status,
      errorMessage: result.errorMessage,
    },
  });

  return { log, result };
}

export async function sendSmtpTestEmail(params: {
  toEmail: string;
  config: SmtpRuntimeConfig;
  brandName?: string;
  domain?: string;
}) {
  const brand = sanitizeHeader(params.brandName || "Educatech");
  const domain = params.domain || "educatech.my.id";
  const subject = `[${brand}] Tes Koneksi SMTP Berhasil`;
  const innerHtml = `
    <h1 style="margin:0 0 12px 0;font-size:20px;color:#FFFFFF;">Koneksi SMTP Berhasil!</h1>
    <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#A1A1AA;">
      Konfigurasi SMTP <strong style="color:#F4F4F5;">${escapeHtml(params.config.host)}:${params.config.port}</strong>
      (${params.config.secure ? "SSL/TLS" : "STARTTLS"}) berhasil mengirim email melalui akun
      <strong style="color:#67E8F9;">${escapeHtml(params.config.user)}</strong>.
    </p>
    <p style="margin:0 0 12px 0;font-size:13px;color:#D4D4D8;">
      Sekarang formulir permintaan demo serta notifikasi invoice/pembayaran di ${escapeHtml(domain)} akan terkirim otomatis melalui SMTP ini.
    </p>`;
  const html = wrapEmailLayout({
    brand,
    domain,
    supportEmail: params.config.fromEmail || params.config.user,
    badge: "SMTP TEST",
    badgeBg: "rgba(99,102,241,0.16)",
    badgeColor: "#A5B4FC",
    title: subject,
    innerHtml,
  });
  const text = `Tes koneksi SMTP ${params.config.host}:${params.config.port} berhasil untuk ${domain}.`;

  try {
    const transporter = createSmtpTransporter({
      ...params.config,
      pass: normalizeGmailAppPassword(params.config.host, params.config.pass),
    });
    await transporter.verify();
    const fromHeader = `"${sanitizeHeader(params.config.fromName || brand)}" <${sanitizeHeader(params.config.fromEmail || params.config.user)}>`;
    await transporter.sendMail({
      from: fromHeader,
      to: sanitizeHeader(params.toEmail),
      subject,
      html,
      text,
    });
    await db.emailLog.create({
      data: {
        invoiceNumber: "SMTP-TEST",
        templateType: "SMTP_TEST",
        recipient: params.toEmail,
        subject,
        provider: "smtp",
        status: "SENT",
        errorMessage: null,
      },
    });
    return { ok: true as const, message: `Email tes berhasil dikirim ke ${params.toEmail}.` };
  } catch (err) {
    const errorMessage = explainSmtpError(err);
    await db.emailLog.create({
      data: {
        invoiceNumber: "SMTP-TEST",
        templateType: "SMTP_TEST",
        recipient: params.toEmail,
        subject,
        provider: "smtp",
        status: "FAILED",
        errorMessage,
      },
    });
    return { ok: false as const, message: errorMessage };
  }
}
