import nodemailer from "nodemailer";
import { Resend } from "resend";
import { decryptSecret, normalizeGmailAppPassword } from "./crypto";
import { db } from "./db";
import {
  buildDemoAccessEmail,
  buildOrderEmail,
  buildSmtpTestEmail,
  type EmailBrandContext,
  type EmailTheme,
} from "./email-templates";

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
  productDetailUrl?: string;
  requiresLogin: boolean;
  demoEmail: string;
  demoPassword: string;
  demoNotes: string;
  brandName?: string;
  domain?: string;
  contactEmail?: string;
}

function sanitizeHeader(text: string): string {
  return text.replace(/[\r\n"]/g, " ").trim();
}

export function explainSmtpError(err: unknown): string {
  const raw = err instanceof Error ? err.message : "Gagal terhubung ke server SMTP.";
  const upper = raw.toUpperCase();
  if (
    upper.includes("535") ||
    upper.includes("INVALID LOGIN") ||
    upper.includes("BADCREDENTIALS") ||
    upper.includes("EAUTH")
  ) {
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

export async function loadEmailBrandContext(
  overrides?: Partial<Pick<EmailBrandContext, "brandName" | "domain" | "contactEmail" | "emailTheme">>
): Promise<EmailBrandContext> {
  const row = await db.siteSetting.findUnique({ where: { id: "default" } });
  const domain = overrides?.domain || row?.domain || "educatech.my.id";
  const theme: EmailTheme =
    overrides?.emailTheme === "dark" || overrides?.emailTheme === "editorial"
      ? overrides.emailTheme
      : row?.emailTheme === "dark"
      ? "dark"
      : "editorial";

  return {
    brandName: overrides?.brandName || row?.brandName || "Educatech",
    domain,
    tagline:
      row?.tagline || "Sistem Aplikasi Siap Pakai, Instalasi & Kustomisasi End-to-End",
    contactEmail: overrides?.contactEmail || row?.contactEmail || `halo@${domain}`,
    whatsappNumber: row?.whatsappNumber || "",
    websiteUrl: row?.websiteUrl || `https://${domain}`,
    footerNote:
      row?.footerNote || "Software Engineering Studio & Independent Systems Architect",
    emailTheme: theme,
  };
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
    const fromEmail = emailMatch
      ? emailMatch[1].trim()
      : envFrom.includes("@")
      ? envFrom.trim()
      : user;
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

export async function sendOrderEmail(type: EmailTemplateType, ctx: OrderEmailContext) {
  const brand = await loadEmailBrandContext({
    brandName: ctx.brandName,
    domain: ctx.domain,
    contactEmail: ctx.contactEmail,
  });

  const { subject, html, text } = buildOrderEmail(
    type,
    {
      invoiceNumber: ctx.invoiceNumber,
      customerName: ctx.customerName,
      customerEmail: ctx.customerEmail,
      organization: ctx.organization,
      totalIdr: ctx.totalIdr,
      status: ctx.status,
      paymentMethod: ctx.paymentMethod,
      createdAt: ctx.createdAt,
      paidAt: ctx.paidAt,
      items: ctx.items,
      orderUrl: ctx.orderUrl,
    },
    brand
  );

  const result = await dispatchEmail({
    to: ctx.customerEmail,
    subject,
    html,
    text,
    replyTo: process.env.EMAIL_REPLY_TO || brand.contactEmail || undefined,
    domainFallback: brand.domain,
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
  const brand = await loadEmailBrandContext({
    brandName: ctx.brandName,
    domain: ctx.domain,
    contactEmail: ctx.contactEmail,
  });
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || brand.websiteUrl || `https://${brand.domain}`).replace(
    /\/+$/,
    ""
  );
  const productDetailUrl = ctx.productDetailUrl || `${baseUrl}/products/${ctx.productSlug}`;

  const { subject, html, text } = buildDemoAccessEmail(
    {
      recipientName: ctx.recipientName,
      recipientEmail: ctx.recipientEmail,
      organization: ctx.organization,
      productName: ctx.productName,
      productSlug: ctx.productSlug,
      demoUrl: ctx.demoUrl,
      productDetailUrl,
      requiresLogin: ctx.requiresLogin,
      demoEmail: ctx.demoEmail,
      demoPassword: ctx.demoPassword,
      demoNotes: ctx.demoNotes,
    },
    brand
  );

  const result = await dispatchEmail({
    to: ctx.recipientEmail,
    subject,
    html,
    text,
    replyTo: process.env.EMAIL_REPLY_TO || brand.contactEmail || undefined,
    domainFallback: brand.domain,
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
  const brand = await loadEmailBrandContext({
    brandName: params.brandName,
    domain: params.domain,
  });

  const normalizedPass = normalizeGmailAppPassword(params.config.host, params.config.pass);
  const { subject, html, text } = buildSmtpTestEmail(
    {
      host: params.config.host,
      port: params.config.port,
      secure: params.config.secure,
      user: params.config.user,
      fromName: sanitizeHeader(params.config.fromName || brand.brandName),
      fromEmail: sanitizeHeader(params.config.fromEmail || params.config.user),
      testedAt: new Date(),
    },
    brand
  );

  try {
    const transporter = createSmtpTransporter({
      ...params.config,
      pass: normalizedPass,
    });
    await transporter.verify();
    const fromHeader = `"${sanitizeHeader(params.config.fromName || brand.brandName)}" <${sanitizeHeader(
      params.config.fromEmail || params.config.user
    )}>`;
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
    return { ok: true as const, message: `Email tes berdesain branding berhasil dikirim ke ${params.toEmail}.` };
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
