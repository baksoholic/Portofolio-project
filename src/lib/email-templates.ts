import { buildWhatsappLink, formatDateId, formatRupiah } from "./utils";

export type EmailTheme = "editorial" | "dark";

export interface EmailBrandContext {
  brandName: string;
  domain: string;
  tagline: string;
  contactEmail: string;
  whatsappNumber: string;
  websiteUrl: string;
  footerNote: string;
  emailTheme: EmailTheme;
}

export type OrderEmailKind =
  | "INVOICE_CREATED"
  | "PAYMENT_PAID"
  | "PAYMENT_EXPIRED"
  | "PAYMENT_FAILED";

export interface OrderTemplateData {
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
}

export interface DemoAccessTemplateData {
  recipientName: string;
  recipientEmail: string;
  organization: string;
  productName: string;
  productSlug: string;
  demoUrl: string;
  productDetailUrl: string;
  requiresLogin: boolean;
  demoEmail: string;
  demoPassword: string;
  demoNotes: string;
}

export interface SmtpTestTemplateData {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  fromName: string;
  fromEmail: string;
  testedAt: Date;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function getBrandInitials(name: string): string {
  const clean = name.replace(/[^a-zA-Z0-9\s]/g, "").trim();
  if (!clean) return "E";
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 1).toUpperCase();
}

function normalizeUrl(raw: string, fallback: string): string {
  const trimmed = (raw || "").trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) return trimmed;
  return fallback;
}

interface ThemePalette {
  outerBg: string;
  cardBg: string;
  cardBorder: string;
  headerBg: string;
  headerBorder: string;
  headingText: string;
  bodyText: string;
  mutedText: string;
  subtleBg: string;
  subtleBorder: string;
  divider: string;
  totalBg: string;
  totalBorder: string;
  totalValueColor: string;
  secondaryBtnBg: string;
  secondaryBtnBorder: string;
  secondaryBtnText: string;
  footerBg: string;
  footerBorder: string;
  footerLink: string;
  stepNumBg: string;
  stepNumText: string;
  noticeWarnBg: string;
  noticeWarnBorder: string;
  noticeWarnText: string;
}

function getPalette(theme: EmailTheme): ThemePalette {
  if (theme === "dark") {
    return {
      outerBg: "#09090B",
      cardBg: "#111114",
      cardBorder: "#27272A",
      headerBg: "#0D0D12",
      headerBorder: "#27272A",
      headingText: "#FAFAFA",
      bodyText: "#D4D4D8",
      mutedText: "#A1A1AA",
      subtleBg: "#09090B",
      subtleBorder: "#27272A",
      divider: "#232329",
      totalBg: "#161626",
      totalBorder: "#3730A3",
      totalValueColor: "#A5B4FC",
      secondaryBtnBg: "#18181B",
      secondaryBtnBorder: "#3F3F46",
      secondaryBtnText: "#E4E4E7",
      footerBg: "#0C0C0F",
      footerBorder: "#27272A",
      footerLink: "#67E8F9",
      stepNumBg: "#1E1B4B",
      stepNumText: "#A5B4FC",
      noticeWarnBg: "#1C1609",
      noticeWarnBorder: "#78350F",
      noticeWarnText: "#FCD34D",
    };
  }

  // Default "editorial" theme: Obsidian branded studio header + crisp light reading body
  return {
    outerBg: "#F4F4F7",
    cardBg: "#FFFFFF",
    cardBorder: "#E4E4E7",
    headerBg: "#09090B",
    headerBorder: "#18181B",
    headingText: "#09090B",
    bodyText: "#3F3F46",
    mutedText: "#71717A",
    subtleBg: "#F8F9FC",
    subtleBorder: "#E4E4E7",
    divider: "#ECECF1",
    totalBg: "#F5F3FF",
    totalBorder: "#DDD6FE",
    totalValueColor: "#4F46E5",
    secondaryBtnBg: "#FFFFFF",
    secondaryBtnBorder: "#D4D4D8",
    secondaryBtnText: "#18181B",
    footerBg: "#FAFAFB",
    footerBorder: "#ECECF1",
    footerLink: "#4F46E5",
    stepNumBg: "#EEF2FF",
    stepNumText: "#4F46E5",
    noticeWarnBg: "#FFFBEB",
    noticeWarnBorder: "#FDE68A",
    noticeWarnText: "#92400E",
  };
}

function renderBrandLayout(params: {
  brand: EmailBrandContext;
  preheader: string;
  title: string;
  badgeText: string;
  badgeBg: string;
  badgeBorder: string;
  badgeColor: string;
  eyebrow: string;
  heroTitle: string;
  bodyHtml: string;
  footerReason: string;
}): string {
  const { brand } = params;
  const p = getPalette(brand.emailTheme);
  const initials = getBrandInitials(brand.brandName);
  const website = normalizeUrl(brand.websiteUrl, `https://${brand.domain}`);
  const waHref = brand.whatsappNumber
    ? buildWhatsappLink(
        brand.whatsappNumber,
        `Halo ${brand.brandName}, saya butuh bantuan terkait informasi dari email ${brand.domain}.`
      )
    : "";
  const year = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="id" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="color-scheme" content="${brand.emailTheme === "dark" ? "dark" : "light dark"}" />
  <meta name="supported-color-schemes" content="${brand.emailTheme === "dark" ? "dark" : "light dark"}" />
  <title>${escapeHtml(params.title)}</title>
  <style>
    @media only screen and (max-width: 600px) {
      .email-container { width: 100% !important; border-radius: 12px !important; }
      .email-pad { padding-left: 20px !important; padding-right: 20px !important; }
      .email-hero-title { font-size: 21px !important; line-height: 1.3 !important; }
      .stack-col { display: block !important; width: 100% !important; padding-right: 0 !important; padding-bottom: 10px !important; }
      .cta-full { display: block !important; text-align: center !important; width: auto !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:${p.outerBg};font-family:'Plus Jakarta Sans',Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;color:${p.bodyText};">
  <!-- Preheader (hidden inbox preview text) -->
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${p.outerBg};opacity:0;">
    ${escapeHtml(params.preheader)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;
  </div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${p.outerBg}" style="background-color:${p.outerBg};width:100%;">
    <tr>
      <td align="center" style="padding:28px 14px 36px 14px;">
        <!-- Main Container -->
        <table role="presentation" class="email-container" width="600" cellspacing="0" cellpadding="0" border="0" bgcolor="${p.cardBg}" style="width:100%;max-width:600px;background-color:${p.cardBg};border:1px solid ${p.cardBorder};border-radius:18px;overflow:hidden;box-shadow:0 12px 36px rgba(9,9,11,0.10);">
          <!-- Signature Gradient Accent Bar -->
          <tr>
            <td height="4" bgcolor="#6366F1" style="height:4px;font-size:0;line-height:0;background:#6366F1;background-image:linear-gradient(90deg,#6366F1 0%,#8B5CF6 52%,#06B6D4 100%);">&nbsp;</td>
          </tr>

          <!-- Obsidian Brand Header -->
          <tr>
            <td class="email-pad" bgcolor="${p.headerBg}" style="background-color:${p.headerBg};background-image:radial-gradient(circle at 92% 10%, rgba(99,102,241,0.28) 0%, rgba(139,92,246,0.10) 35%, rgba(9,9,11,0) 70%);padding:24px 32px 26px 32px;border-bottom:1px solid ${p.headerBorder};">
              <!-- Top Brand Row -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="left" valign="middle">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td width="38" height="38" align="center" valign="middle" bgcolor="#6366F1" style="width:38px;height:38px;border-radius:10px;background:#6366F1;background-image:linear-gradient(135deg,#6366F1 0%,#8B5CF6 55%,#06B6D4 100%);color:#FFFFFF;font-size:17px;font-weight:800;letter-spacing:-0.04em;line-height:38px;">
                          ${escapeHtml(initials)}
                        </td>
                        <td style="padding-left:12px;" valign="middle">
                          <div style="font-size:17px;font-weight:800;color:#FFFFFF;letter-spacing:-0.03em;line-height:1.15;">
                            ${escapeHtml(brand.brandName)}<span style="color:#818CF8;">.</span>
                          </div>
                          <div style="font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:10px;color:#A1A1AA;letter-spacing:0.04em;padding-top:2px;">
                            ${escapeHtml(brand.domain)}
                          </div>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;padding:5px 11px;border-radius:999px;background-color:${params.badgeBg};border:1px solid ${params.badgeBorder};color:${params.badgeColor};font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:10px;font-weight:700;letter-spacing:0.06em;white-space:nowrap;">
                      ${escapeHtml(params.badgeText)}
                    </span>
                  </td>
                </tr>
              </table>

              <!-- Hero Title inside Obsidian Banner -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:22px;">
                <tr>
                  <td>
                    <div style="font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:10px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:#67E8F9;margin-bottom:6px;">
                      ${escapeHtml(params.eyebrow)}
                    </div>
                    <h1 class="email-hero-title" style="margin:0;font-size:24px;font-weight:800;line-height:1.25;letter-spacing:-0.03em;color:#FFFFFF;">
                      ${escapeHtml(params.heroTitle)}
                    </h1>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td class="email-pad" style="padding:28px 32px 30px 32px;background-color:${p.cardBg};">
              ${params.bodyHtml}
            </td>
          </tr>

          <!-- Branded Footer -->
          <tr>
            <td class="email-pad" bgcolor="${p.footerBg}" style="background-color:${p.footerBg};border-top:1px solid ${p.footerBorder};padding:22px 32px 24px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="padding-bottom:12px;">
                    <div style="font-size:13px;font-weight:700;color:${p.headingText};">
                      ${escapeHtml(brand.brandName)}<span style="color:#6366F1;">.</span>
                      <span style="font-weight:400;color:${p.mutedText};"> &mdash; ${escapeHtml(brand.tagline)}</span>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom:14px;font-size:12px;line-height:1.6;">
                    <a href="${escapeHtml(website)}" style="color:${p.footerLink};text-decoration:none;font-weight:600;">Website</a>
                    <span style="color:${p.mutedText};">&nbsp;&bull;&nbsp;</span>
                    <a href="mailto:${escapeHtml(brand.contactEmail)}" style="color:${p.footerLink};text-decoration:none;font-weight:600;">${escapeHtml(brand.contactEmail)}</a>
                    ${
                      waHref
                        ? `<span style="color:${p.mutedText};">&nbsp;&bull;&nbsp;</span><a href="${escapeHtml(waHref)}" style="color:${p.footerLink};text-decoration:none;font-weight:600;">WhatsApp</a>`
                        : ""
                    }
                  </td>
                </tr>
                <tr>
                  <td style="border-top:1px solid ${p.footerBorder};padding-top:12px;font-size:11px;line-height:1.55;color:${p.mutedText};">
                    ${escapeHtml(params.footerReason)}<br />
                    &copy; ${year} ${escapeHtml(brand.brandName)} (${escapeHtml(brand.domain)}). ${escapeHtml(brand.footerNote)}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function renderPrimaryButton(href: string, label: string): string {
  return `<table role="presentation" cellspacing="0" cellpadding="0" border="0">
    <tr>
      <td align="center" bgcolor="#6366F1" style="border-radius:10px;background:#6366F1;background-image:linear-gradient(135deg,#6366F1 0%,#8B5CF6 100%);box-shadow:0 6px 18px rgba(99,102,241,0.30);">
        <a href="${escapeHtml(href)}" class="cta-full" style="display:inline-block;padding:13px 24px;font-size:14px;font-weight:700;color:#FFFFFF;text-decoration:none;letter-spacing:-0.01em;border-radius:10px;">
          ${escapeHtml(label)} &rarr;
        </a>
      </td>
    </tr>
  </table>`;
}

function renderSecondaryButton(href: string, label: string, p: ThemePalette): string {
  return `<table role="presentation" cellspacing="0" cellpadding="0" border="0">
    <tr>
      <td align="center" bgcolor="${p.secondaryBtnBg}" style="border-radius:10px;background-color:${p.secondaryBtnBg};border:1px solid ${p.secondaryBtnBorder};">
        <a href="${escapeHtml(href)}" class="cta-full" style="display:inline-block;padding:12px 20px;font-size:13px;font-weight:600;color:${p.secondaryBtnText};text-decoration:none;border-radius:10px;">
          ${escapeHtml(label)}
        </a>
      </td>
    </tr>
  </table>`;
}

export function buildOrderEmail(
  type: OrderEmailKind,
  ctx: OrderTemplateData,
  brand: EmailBrandContext
): { subject: string; html: string; text: string } {
  const p = getPalette(brand.emailTheme);
  const waHref = brand.whatsappNumber
    ? buildWhatsappLink(
        brand.whatsappNumber,
        `Halo ${brand.brandName}, saya ingin konfirmasi pesanan ${ctx.invoiceNumber}.`
      )
    : "";

  const metaMap: Record<
    OrderEmailKind,
    {
      badge: string;
      badgeBg: string;
      badgeBorder: string;
      badgeColor: string;
      eyebrow: string;
      heroTitle: string;
      lead: string;
      subject: string;
      preheader: string;
      cta: string;
      statusLabel: string;
      statusColor: string;
      steps?: Array<{ num: string; title: string; desc: string }>;
    }
  > = {
    INVOICE_CREATED: {
      badge: "INVOICE BARU",
      badgeBg: "rgba(99,102,241,0.18)",
      badgeBorder: "rgba(129,140,248,0.45)",
      badgeColor: "#C7D2FE",
      eyebrow: `Invoice • ${ctx.invoiceNumber}`,
      heroTitle: "Pesanan Anda Telah Tercatat",
      lead:
        ctx.totalIdr > 0
          ? "Terima kasih telah memesan layanan kami. Silakan selesaikan pembayaran melalui tautan invoice di bawah agar proses instalasi atau serah terima segera dijadwalkan."
          : "Permintaan penawaran khusus / kustomisasi Anda telah kami terima. Kami akan meninjau kebutuhan ruang lingkup proyek dan segera menghubungi Anda.",
      subject: `[${brand.brandName}] Invoice ${ctx.invoiceNumber} Dibuat`,
      preheader: `Pesanan ${ctx.invoiceNumber} sebesar ${ctx.totalIdr > 0 ? formatRupiah(ctx.totalIdr) : "Menunggu Penawaran"} menunggu tindak lanjut.`,
      cta: ctx.totalIdr > 0 ? "Lanjutkan Pembayaran" : "Lihat Status Permintaan",
      statusLabel: "Menunggu Pembayaran",
      statusColor: "#6366F1",
      steps: [
        { num: "01", title: "Selesaikan Pembayaran", desc: "Pilih metode pembayaran pada tautan invoice resmi di atas." },
        { num: "02", title: "Verifikasi Otomatis", desc: "Bukti lunas dikirim ke email Anda begitu pembayaran terkonfirmasi." },
        { num: "03", title: "Kick-off & Instalasi", desc: "Jadwal deploy server, serah terima lisensi, dan onboarding dimulai." },
      ],
    },
    PAYMENT_PAID: {
      badge: "LUNAS",
      badgeBg: "rgba(6,182,212,0.18)",
      badgeBorder: "rgba(103,232,249,0.45)",
      badgeColor: "#A5F3FC",
      eyebrow: `Bukti Pembayaran • ${ctx.invoiceNumber}`,
      heroTitle: "Pembayaran Berhasil Diverifikasi",
      lead: "Terima kasih! Pembayaran Anda telah diterima secara penuh. Simpan email ini sebagai bukti transaksi resmi Anda bersama kami.",
      subject: `[${brand.brandName}] Pembayaran Lunas — ${ctx.invoiceNumber}`,
      preheader: `Pembayaran untuk ${ctx.invoiceNumber} (${formatRupiah(ctx.totalIdr)}) berhasil diverifikasi.`,
      cta: "Buka Bukti Pembayaran",
      statusLabel: "Lunas (Verified)",
      statusColor: "#0891B2",
      steps: [
        { num: "01", title: "Koordinasi Akses Server", desc: "Kami menghubungi Anda via email/WA untuk detail domain & VPS." },
        { num: "02", title: "Setup & Deployment", desc: "Instalasi aplikasi, SSL, database, dan akun admin awal." },
        { num: "03", title: "Serah Terima & Panduan", desc: "Uji coba bersama beserta dokumentasi operasional." },
      ],
    },
    PAYMENT_EXPIRED: {
      badge: "KEDALUWARSA",
      badgeBg: "rgba(245,158,11,0.18)",
      badgeBorder: "rgba(252,211,77,0.45)",
      badgeColor: "#FDE68A",
      eyebrow: `Status Invoice • ${ctx.invoiceNumber}`,
      heroTitle: "Batas Waktu Pembayaran Berakhir",
      lead: "Batas waktu penyelesaian invoice ini telah terlewati sehingga transaksi dibatalkan otomatis. Anda tetap dapat membuat pesanan baru kapan saja.",
      subject: `[${brand.brandName}] Invoice ${ctx.invoiceNumber} Kedaluwarsa`,
      preheader: `Batas waktu pembayaran invoice ${ctx.invoiceNumber} telah berakhir.`,
      cta: "Lihat Rincian Invoice",
      statusLabel: "Kedaluwarsa",
      statusColor: "#D97706",
    },
    PAYMENT_FAILED: {
      badge: "GAGAL",
      badgeBg: "rgba(244,63,94,0.18)",
      badgeBorder: "rgba(253,164,175,0.45)",
      badgeColor: "#FECDD3",
      eyebrow: `Status Pembayaran • ${ctx.invoiceNumber}`,
      heroTitle: "Pembayaran Belum Berhasil Diproses",
      lead: "Transaksi Anda tidak dapat diselesaikan oleh penyedia pembayaran. Silakan ulangi proses pembayaran atau hubungi kami untuk opsi alternatif.",
      subject: `[${brand.brandName}] Pembayaran Gagal — ${ctx.invoiceNumber}`,
      preheader: `Transaksi ${ctx.invoiceNumber} belum berhasil diproses. Silakan coba kembali.`,
      cta: "Coba Pembayaran Ulang",
      statusLabel: "Gagal",
      statusColor: "#E11D48",
    },
  };

  const m = metaMap[type];

  const rowsHtml = ctx.items
    .map(
      (item, idx) => `
      <tr>
        <td style="padding:13px 16px;${idx < ctx.items.length - 1 ? `border-bottom:1px solid ${p.divider};` : ""}color:${p.headingText};font-size:13px;line-height:1.45;">
          <div style="font-weight:700;">${escapeHtml(item.packageName)}</div>
          <div style="color:${p.mutedText};font-size:12px;margin-top:2px;">
            ${escapeHtml(item.productName)} &times; ${item.quantity}
          </div>
        </td>
        <td align="right" valign="top" style="padding:13px 16px;${idx < ctx.items.length - 1 ? `border-bottom:1px solid ${p.divider};` : ""}color:${p.headingText};font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:13px;font-weight:600;white-space:nowrap;">
          ${item.isCustomQuote ? "Penawaran" : escapeHtml(formatRupiah(item.lineTotalIdr))}
        </td>
      </tr>`
    )
    .join("");

  const stepsHtml = m.steps
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:24px;border-top:1px solid ${p.divider};padding-top:20px;">
        <tr>
          <td colspan="3" style="font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:10px;font-weight:700;letter-spacing:0.10em;text-transform:uppercase;color:${p.mutedText};padding-bottom:12px;">
            Langkah Berikutnya
          </td>
        </tr>
        <tr>
          ${m.steps
            .map(
              (s, i) => `
            <td class="stack-col" width="33.33%" valign="top" style="width:33.33%;${i < 2 ? "padding-right:12px;" : ""}">
              <div style="display:inline-block;padding:2px 7px;border-radius:6px;background-color:${p.stepNumBg};color:${p.stepNumText};font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:10px;font-weight:700;margin-bottom:6px;">
                ${s.num}
              </div>
              <div style="font-size:12px;font-weight:700;color:${p.headingText};margin-bottom:3px;">
                ${escapeHtml(s.title)}
              </div>
              <div style="font-size:11px;line-height:1.45;color:${p.mutedText};">
                ${escapeHtml(s.desc)}
              </div>
            </td>`
            )
            .join("")}
        </tr>
      </table>`
    : "";

  const bodyHtml = `
    <p style="margin:0 0 18px 0;font-size:14px;line-height:1.65;color:${p.bodyText};">
      Halo <strong style="color:${p.headingText};">${escapeHtml(ctx.customerName)}</strong>,<br />
      ${escapeHtml(m.lead)}
    </p>

    <!-- Metadata Card -->
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${p.subtleBg}" style="background-color:${p.subtleBg};border:1px solid ${p.subtleBorder};border-radius:12px;margin-bottom:18px;">
      <tr>
        <td style="padding:14px 16px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
            <tr>
              <td style="padding:4px 0;font-size:12px;color:${p.mutedText};">Nomor Invoice</td>
              <td align="right" style="padding:4px 0;font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:12px;font-weight:700;color:${p.headingText};">${escapeHtml(ctx.invoiceNumber)}</td>
            </tr>
            <tr>
              <td style="padding:4px 0;font-size:12px;color:${p.mutedText};">Status</td>
              <td align="right" style="padding:4px 0;font-size:12px;font-weight:700;color:${m.statusColor};">${escapeHtml(m.statusLabel)}</td>
            </tr>
            <tr>
              <td style="padding:4px 0;font-size:12px;color:${p.mutedText};">Tanggal</td>
              <td align="right" style="padding:4px 0;font-size:12px;color:${p.headingText};">${escapeHtml(formatDateId(ctx.paidAt || ctx.createdAt, true))}</td>
            </tr>
            ${
              ctx.organization
                ? `<tr>
                    <td style="padding:4px 0;font-size:12px;color:${p.mutedText};">Instansi / Lembaga</td>
                    <td align="right" style="padding:4px 0;font-size:12px;color:${p.headingText};">${escapeHtml(ctx.organization)}</td>
                  </tr>`
                : ""
            }
            ${
              ctx.paymentMethod
                ? `<tr>
                    <td style="padding:4px 0;font-size:12px;color:${p.mutedText};">Metode Pembayaran</td>
                    <td align="right" style="padding:4px 0;font-size:12px;color:${p.headingText};">${escapeHtml(ctx.paymentMethod)}</td>
                  </tr>`
                : ""
            }
          </table>
        </td>
      </tr>
    </table>

    <!-- Line Items Table -->
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid ${p.subtleBorder};border-radius:12px;overflow:hidden;margin-bottom:14px;">
      <tr bgcolor="${p.subtleBg}" style="background-color:${p.subtleBg};">
        <td style="padding:9px 16px;border-bottom:1px solid ${p.divider};font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:10px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${p.mutedText};">
          Rincian Layanan
        </td>
        <td align="right" style="padding:9px 16px;border-bottom:1px solid ${p.divider};font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:10px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${p.mutedText};">
          Subtotal
        </td>
      </tr>
      ${rowsHtml}
    </table>

    <!-- Highlighted Total Bar -->
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${p.totalBg}" style="background-color:${p.totalBg};border:1px solid ${p.totalBorder};border-radius:12px;margin-bottom:24px;">
      <tr>
        <td style="padding:14px 18px;font-size:13px;font-weight:700;color:${p.headingText};">
          Total Tagihan
        </td>
        <td align="right" style="padding:14px 18px;font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:19px;font-weight:800;color:${p.totalValueColor};letter-spacing:-0.02em;">
          ${ctx.totalIdr > 0 ? escapeHtml(formatRupiah(ctx.totalIdr)) : "Menunggu Penawaran"}
        </td>
      </tr>
    </table>

    <!-- CTA Buttons -->
    <table role="presentation" cellspacing="0" cellpadding="0" border="0">
      <tr>
        <td class="stack-col" style="padding-right:10px;">
          ${renderPrimaryButton(ctx.orderUrl, m.cta)}
        </td>
        ${
          waHref
            ? `<td class="stack-col">
                ${renderSecondaryButton(waHref, "Konfirmasi WhatsApp", p)}
              </td>`
            : ""
        }
      </tr>
    </table>

    ${stepsHtml}
  `;

  const html = renderBrandLayout({
    brand,
    preheader: m.preheader,
    title: m.subject,
    badgeText: m.badge,
    badgeBg: m.badgeBg,
    badgeBorder: m.badgeBorder,
    badgeColor: m.badgeColor,
    eyebrow: m.eyebrow,
    heroTitle: m.heroTitle,
    bodyHtml,
    footerReason: `Email transaksi ini dikirim otomatis ke ${ctx.customerEmail} dari sistem ${brand.domain}.`,
  });

  const text = [
    `${brand.brandName} (${brand.domain}) — ${m.heroTitle}`,
    `Halo ${ctx.customerName},`,
    m.lead,
    `Invoice: ${ctx.invoiceNumber}`,
    `Status: ${m.statusLabel}`,
    `Total: ${ctx.totalIdr > 0 ? formatRupiah(ctx.totalIdr) : "Menunggu Penawaran"}`,
    `Tautan: ${ctx.orderUrl}`,
    `Kontak: ${brand.contactEmail}`,
  ].join("\n\n");

  return { subject: m.subject, html, text };
}

export function buildDemoAccessEmail(
  ctx: DemoAccessTemplateData,
  brand: EmailBrandContext
): { subject: string; html: string; text: string } {
  const p = getPalette(brand.emailTheme);
  const subject = `[${brand.brandName}] Akses & Password Live Demo: ${ctx.productName}`;
  const waHref = brand.whatsappNumber
    ? buildWhatsappLink(
        brand.whatsappNumber,
        `Halo ${brand.brandName}, saya ${ctx.recipientName} dari ${ctx.organization}. Saya baru mencoba demo ${ctx.productName} dan ingin berdiskusi.`
      )
    : "";

  // VIP Dark Access Pass Card (high contrast in both Editorial & Dark themes)
  const accessPassHtml = ctx.requiresLogin
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#0C0C12" style="background-color:#0C0C12;background-image:linear-gradient(155deg,#0D0E17 0%,#141326 60%,#0D1820 100%);border:1px solid #3730A3;border-radius:14px;overflow:hidden;margin:20px 0 22px 0;">
        <tr>
          <td height="3" bgcolor="#06B6D4" style="height:3px;font-size:0;line-height:0;background:#6366F1;background-image:linear-gradient(90deg,#6366F1,#06B6D4);">&nbsp;</td>
        </tr>
        <tr>
          <td style="padding:20px 22px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-bottom:14px;">
              <tr>
                <td style="font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:10px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#67E8F9;">
                  VIP DEMO ACCESS PASS
                </td>
                <td align="right" style="font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:10px;color:#A1A1AA;">
                  ${escapeHtml(ctx.productSlug.toUpperCase())}
                </td>
              </tr>
            </table>

            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
              <tr>
                <td style="padding:7px 0;border-bottom:1px solid rgba(255,255,255,0.08);font-size:11px;color:#A1A1AA;width:110px;">
                  URL Demo
                </td>
                <td style="padding:7px 0;border-bottom:1px solid rgba(255,255,255,0.08);font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:12px;word-break:break-all;">
                  <a href="${escapeHtml(ctx.demoUrl)}" style="color:#67E8F9;text-decoration:none;font-weight:600;">${escapeHtml(ctx.demoUrl)}</a>
                </td>
              </tr>
              <tr>
                <td style="padding:10px 0 8px 0;border-bottom:1px solid rgba(255,255,255,0.08);font-size:11px;color:#A1A1AA;">
                  Email Login
                </td>
                <td style="padding:10px 0 8px 0;border-bottom:1px solid rgba(255,255,255,0.08);font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:13px;font-weight:700;color:#FFFFFF;word-break:break-all;">
                  ${escapeHtml(ctx.demoEmail)}
                </td>
              </tr>
              <tr>
                <td style="padding:12px 0 2px 0;font-size:11px;color:#A1A1AA;" valign="middle">
                  Password
                </td>
                <td style="padding:12px 0 2px 0;" valign="middle">
                  <span style="display:inline-block;padding:6px 12px;border-radius:8px;background-color:rgba(99,102,241,0.22);border:1px solid rgba(129,140,248,0.50);font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:15px;font-weight:800;color:#E0E7FF;letter-spacing:0.04em;">
                    ${escapeHtml(ctx.demoPassword)}
                  </span>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>`
    : `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#0C141A" style="background-color:#0C141A;border:1px solid #0891B2;border-radius:14px;margin:20px 0 22px 0;">
        <tr>
          <td style="padding:20px 22px;">
            <div style="font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:10px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#67E8F9;margin-bottom:6px;">
              AKSES LANGSUNG TANPA LOGIN
            </div>
            <div style="font-size:14px;font-weight:700;color:#FFFFFF;margin-bottom:6px;">
              Sandbox interaktif siap digunakan di browser Anda
            </div>
            <div style="font-size:12px;line-height:1.55;color:#CBD5E1;">
              Klik tombol di bawah untuk langsung mengeksplorasi seluruh fitur ${escapeHtml(ctx.productName)} dengan data simulasi.
            </div>
          </td>
        </tr>
      </table>`;

  const bodyHtml = `
    <p style="margin:0 0 12px 0;font-size:14px;line-height:1.65;color:${p.bodyText};">
      Halo <strong style="color:${p.headingText};">${escapeHtml(ctx.recipientName)}</strong>
      <span style="color:${p.mutedText};">(${escapeHtml(ctx.organization)})</span>,
    </p>
    <p style="margin:0;font-size:14px;line-height:1.65;color:${p.bodyText};">
      Terima kasih telah meminta akses live demo <strong style="color:${p.headingText};">${escapeHtml(ctx.productName)}</strong>.
      Berikut kartu akses khusus yang dapat langsung Anda gunakan untuk menguji alur kerja sistem:
    </p>

    ${accessPassHtml}

    ${
      ctx.demoNotes
        ? `<p style="margin:0 0 20px 0;font-size:13px;line-height:1.6;color:${p.bodyText};">${escapeHtml(ctx.demoNotes)}</p>`
        : ""
    }

    <!-- CTA Row -->
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-bottom:24px;">
      <tr>
        <td class="stack-col" style="padding-right:10px;">
          ${renderPrimaryButton(ctx.demoUrl, "Buka Live Demo Sekarang")}
        </td>
        <td class="stack-col">
          ${renderSecondaryButton(ctx.productDetailUrl, "Lihat Detail & Paket", p)}
        </td>
      </tr>
    </table>

    <!-- Quick Start 3-Step Guide -->
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top:1px solid ${p.divider};padding-top:20px;margin-bottom:20px;">
      <tr>
        <td colspan="3" style="font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:10px;font-weight:700;letter-spacing:0.10em;text-transform:uppercase;color:${p.mutedText};padding-bottom:12px;">
          Panduan Cepat Mulai
        </td>
      </tr>
      <tr>
        <td class="stack-col" width="33.33%" valign="top" style="width:33.33%;padding-right:12px;">
          <div style="display:inline-block;padding:2px 7px;border-radius:6px;background-color:${p.stepNumBg};color:${p.stepNumText};font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:10px;font-weight:700;margin-bottom:6px;">01</div>
          <div style="font-size:12px;font-weight:700;color:${p.headingText};margin-bottom:3px;">Buka Tautan Demo</div>
          <div style="font-size:11px;line-height:1.45;color:${p.mutedText};">Akses URL demo melalui tombol di atas dari laptop atau ponsel.</div>
        </td>
        <td class="stack-col" width="33.33%" valign="top" style="width:33.33%;padding-right:12px;">
          <div style="display:inline-block;padding:2px 7px;border-radius:6px;background-color:${p.stepNumBg};color:${p.stepNumText};font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:10px;font-weight:700;margin-bottom:6px;">02</div>
          <div style="font-size:12px;font-weight:700;color:${p.headingText};margin-bottom:3px;">Masuk ke Aplikasi</div>
          <div style="font-size:11px;line-height:1.45;color:${p.mutedText};">${ctx.requiresLogin ? "Salin email & password dari Access Pass di atas." : "Langsung jelajahi tanpa perlu kata sandi."}</div>
        </td>
        <td class="stack-col" width="33.33%" valign="top" style="width:33.33%;">
          <div style="display:inline-block;padding:2px 7px;border-radius:6px;background-color:${p.stepNumBg};color:${p.stepNumText};font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:10px;font-weight:700;margin-bottom:6px;">03</div>
          <div style="font-size:12px;font-weight:700;color:${p.headingText};margin-bottom:3px;">Jadwalkan Konsultasi</div>
          <div style="font-size:11px;line-height:1.45;color:${p.mutedText};">Tertarik instalasi atau kustomisasi? Balas email atau WA kami.</div>
        </td>
      </tr>
    </table>

    <!-- Security Notice -->
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${p.noticeWarnBg}" style="background-color:${p.noticeWarnBg};border:1px solid ${p.noticeWarnBorder};border-radius:10px;">
      <tr>
        <td style="padding:12px 14px;font-size:12px;line-height:1.55;color:${p.noticeWarnText};">
          <strong>Catatan Keamanan Sandbox:</strong> Lingkungan demo menggunakan data simulasi terisolasi. Mohon tidak mengunggah data asli lembaga, file rahasia, atau informasi pribadi sensitif selama pengujian.
        </td>
      </tr>
    </table>

    ${
      waHref
        ? `<p style="margin:18px 0 0 0;font-size:12px;color:${p.mutedText};">
            Butuh sesi demo terpandu bersama kami? <a href="${escapeHtml(waHref)}" style="color:${p.footerLink};font-weight:700;text-decoration:none;">Hubungi via WhatsApp &rarr;</a>
          </p>`
        : ""
    }
  `;

  const html = renderBrandLayout({
    brand,
    preheader: ctx.requiresLogin
      ? `Password dan link akses live demo ${ctx.productName} untuk ${ctx.organization} sudah siap.`
      : `Link akses langsung live demo ${ctx.productName} siap digunakan.`,
    title: subject,
    badgeText: "AKSES DEMO",
    badgeBg: "rgba(6,182,212,0.18)",
    badgeBorder: "rgba(103,232,249,0.45)",
    badgeColor: "#A5F3FC",
    eyebrow: `Live Sandbox • ${ctx.productSlug}`,
    heroTitle: "Kartu Akses Live Demo Anda",
    bodyHtml,
    footerReason: `Anda menerima email ini karena mengajukan permintaan akses live demo di ${brand.domain}.`,
  });

  const textLines = [
    `${brand.brandName} (${brand.domain}) — Akses Live Demo`,
    `Halo ${ctx.recipientName} (${ctx.organization}),`,
    `Terima kasih telah meminta akses live demo ${ctx.productName}.`,
    `URL Demo: ${ctx.demoUrl}`,
  ];
  if (ctx.requiresLogin) {
    textLines.push(`Email Login: ${ctx.demoEmail}`);
    textLines.push(`Password: ${ctx.demoPassword}`);
  } else {
    textLines.push("Demo ini dapat diakses langsung tanpa login.");
  }
  if (ctx.demoNotes) textLines.push(ctx.demoNotes);
  textLines.push(`Detail & Paket: ${ctx.productDetailUrl}`);
  textLines.push("Catatan: gunakan data dummy saja selama mencoba lingkungan demo.");

  return { subject, html, text: textLines.join("\n\n") };
}

export function buildSmtpTestEmail(
  data: SmtpTestTemplateData,
  brand: EmailBrandContext
): { subject: string; html: string; text: string } {
  const p = getPalette(brand.emailTheme);
  const subject = `[${brand.brandName}] Tes Koneksi SMTP Berhasil`;
  const website = normalizeUrl(brand.websiteUrl, `https://${brand.domain}`);

  const bodyHtml = `
    <p style="margin:0 0 18px 0;font-size:14px;line-height:1.65;color:${p.bodyText};">
      Selamat! Konfigurasi email keluar pada panel master <strong style="color:${p.headingText};">${escapeHtml(brand.brandName)}</strong>
      berhasil terhubung dan terautentikasi. Mulai sekarang, seluruh email <strong>password akses demo</strong> serta
      <strong>notifikasi invoice &amp; pembayaran</strong> akan terkirim otomatis dengan desain branding ini.
    </p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${p.subtleBg}" style="background-color:${p.subtleBg};border:1px solid ${p.subtleBorder};border-radius:12px;margin-bottom:22px;">
      <tr>
        <td style="padding:16px 18px;">
          <div style="font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:10px;font-weight:700;letter-spacing:0.10em;text-transform:uppercase;color:#0891B2;margin-bottom:10px;">
            Ringkasan Diagnostik SMTP
          </div>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
            <tr>
              <td style="padding:5px 0;font-size:12px;color:${p.mutedText};">Status</td>
              <td align="right" style="padding:5px 0;font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:12px;font-weight:700;color:#0891B2;">TERVERIFIKASI</td>
            </tr>
            <tr>
              <td style="padding:5px 0;font-size:12px;color:${p.mutedText};">Host / Port</td>
              <td align="right" style="padding:5px 0;font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:12px;color:${p.headingText};">${escapeHtml(data.host)}:${data.port}</td>
            </tr>
            <tr>
              <td style="padding:5px 0;font-size:12px;color:${p.mutedText};">Enkripsi</td>
              <td align="right" style="padding:5px 0;font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:12px;color:${p.headingText};">${data.secure ? "SSL / TLS" : "STARTTLS"}</td>
            </tr>
            <tr>
              <td style="padding:5px 0;font-size:12px;color:${p.mutedText};">Akun SMTP</td>
              <td align="right" style="padding:5px 0;font-family:'JetBrains Mono','SFMono-Regular',Consolas,monospace;font-size:12px;color:${p.headingText};">${escapeHtml(data.user)}</td>
            </tr>
            <tr>
              <td style="padding:5px 0;font-size:12px;color:${p.mutedText};">Pengirim</td>
              <td align="right" style="padding:5px 0;font-size:12px;color:${p.headingText};">${escapeHtml(data.fromName)} &lt;${escapeHtml(data.fromEmail)}&gt;</td>
            </tr>
            <tr>
              <td style="padding:5px 0;font-size:12px;color:${p.mutedText};">Waktu Uji</td>
              <td align="right" style="padding:5px 0;font-size:12px;color:${p.headingText};">${escapeHtml(formatDateId(data.testedAt, true))}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    ${renderPrimaryButton(`${website.replace(/\/+$/, "")}/admin/settings`, "Buka Panel Pengaturan")}
  `;

  const html = renderBrandLayout({
    brand,
    preheader: `Koneksi SMTP ${data.host}:${data.port} berhasil terverifikasi untuk ${brand.domain}.`,
    title: subject,
    badgeText: "SMTP OK",
    badgeBg: "rgba(99,102,241,0.18)",
    badgeBorder: "rgba(129,140,248,0.45)",
    badgeColor: "#C7D2FE",
    eyebrow: "Diagnostik Email Sistem",
    heroTitle: "Koneksi SMTP Gmail Berhasil",
    bodyHtml,
    footerReason: `Email uji coba ini dikirim dari Panel Admin CMS ${brand.domain}.`,
  });

  const text = `Tes koneksi SMTP ${data.host}:${data.port} (${data.secure ? "SSL/TLS" : "STARTTLS"}) berhasil untuk ${brand.brandName} (${brand.domain}).`;

  return { subject, html, text };
}
