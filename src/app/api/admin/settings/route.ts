import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { encryptSecret, normalizeGmailAppPassword } from "@/lib/crypto";
import { db } from "@/lib/db";
import { getSiteSettings } from "@/lib/queries";
import { siteSettingSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

async function getAdminSettingsPayload() {
  const [settings, raw, emailLogs, faqs, demoLeadsCount] = await Promise.all([
    getSiteSettings(),
    db.siteSetting.findUnique({
      where: { id: "default" },
      select: {
        demoGateEnabled: true,
        smtpEnabled: true,
        smtpHost: true,
        smtpPort: true,
        smtpSecure: true,
        smtpUser: true,
        smtpPassEnc: true,
        smtpFromName: true,
        smtpFromEmail: true,
        emailTheme: true,
      },
    }),
    db.emailLog.findMany({ orderBy: { createdAt: "desc" }, take: 40 }),
    db.faqItem.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    db.demoLead.count(),
  ]);

  return {
    settings: {
      ...settings,
      demoGateEnabled: raw?.demoGateEnabled ?? true,
    },
    smtpConfig: {
      smtpEnabled: raw?.smtpEnabled ?? false,
      smtpHost: raw?.smtpHost || "smtp.gmail.com",
      smtpPort: raw?.smtpPort || 587,
      smtpSecure: raw?.smtpSecure ?? false,
      smtpUser: raw?.smtpUser || "",
      smtpPassConfigured: Boolean(raw?.smtpPassEnc && raw.smtpPassEnc.length > 0),
      smtpFromName: raw?.smtpFromName || settings.brandName || "Educatech",
      smtpFromEmail: raw?.smtpFromEmail || "",
      emailTheme: (raw?.emailTheme === "dark" ? "dark" : "editorial") as "editorial" | "dark",
      envSmtpFallbackReady: Boolean(
        process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
      ),
      envResendFallbackReady: Boolean(process.env.RESEND_API_KEY),
    },
    emailLogs,
    faqs,
    demoLeadsCount,
  };
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const payload = await getAdminSettingsPayload();
  return NextResponse.json(payload);
}

export async function PATCH(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = siteSettingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Pengaturan situs tidak valid.", issues: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const smtpData: Record<string, unknown> = {};
    if (d.demoGateEnabled !== undefined) smtpData.demoGateEnabled = d.demoGateEnabled;
    if (d.smtpEnabled !== undefined) smtpData.smtpEnabled = d.smtpEnabled;
    if (d.smtpHost !== undefined) smtpData.smtpHost = d.smtpHost;
    if (d.smtpPort !== undefined) smtpData.smtpPort = d.smtpPort;
    if (d.smtpSecure !== undefined) smtpData.smtpSecure = d.smtpSecure;
    if (d.smtpUser !== undefined) smtpData.smtpUser = d.smtpUser;
    if (d.smtpFromName !== undefined) smtpData.smtpFromName = d.smtpFromName;
    if (d.smtpFromEmail !== undefined) smtpData.smtpFromEmail = d.smtpFromEmail;
    if (d.emailTheme !== undefined) smtpData.emailTheme = d.emailTheme;

    if (d.clearSmtpPass) {
      smtpData.smtpPassEnc = "";
    } else if (d.smtpPass && d.smtpPass.trim().length > 0) {
      const hostForNorm = d.smtpHost || "smtp.gmail.com";
      const normalized = normalizeGmailAppPassword(hostForNorm, d.smtpPass);
      smtpData.smtpPassEnc = encryptSecret(normalized);
    }

    await db.siteSetting.upsert({
      where: { id: "default" },
      update: {
        brandName: d.brandName,
        domain: d.domain,
        tagline: d.tagline,
        heroTitle: d.heroTitle,
        heroSubtitle: d.heroSubtitle,
        contactEmail: d.contactEmail,
        whatsappNumber: d.whatsappNumber,
        githubUrl: d.githubUrl,
        linkedinUrl: d.linkedinUrl,
        instagramUrl: d.instagramUrl,
        websiteUrl: d.websiteUrl,
        priceDisplayMode: d.priceDisplayMode,
        paymentMode: d.paymentMode,
        footerNote: d.footerNote,
        ...(d.heroStats ? { heroStatsJson: JSON.stringify(d.heroStats) } : {}),
        ...smtpData,
      },
      create: {
        id: "default",
        brandName: d.brandName,
        domain: d.domain,
        tagline: d.tagline,
        heroTitle: d.heroTitle,
        heroSubtitle: d.heroSubtitle,
        contactEmail: d.contactEmail,
        whatsappNumber: d.whatsappNumber,
        githubUrl: d.githubUrl,
        linkedinUrl: d.linkedinUrl,
        instagramUrl: d.instagramUrl,
        websiteUrl: d.websiteUrl,
        priceDisplayMode: d.priceDisplayMode,
        paymentMode: d.paymentMode,
        footerNote: d.footerNote,
        heroStatsJson: JSON.stringify(d.heroStats || []),
        ...smtpData,
      },
    });

    const payload = await getAdminSettingsPayload();
    return NextResponse.json(payload);
  } catch (err) {
    console.error("PATCH /api/admin/settings error:", err);
    return NextResponse.json({ error: "Gagal menyimpan pengaturan." }, { status: 400 });
  }
}
