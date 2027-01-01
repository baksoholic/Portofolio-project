import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSiteSettings } from "@/lib/queries";
import { siteSettingSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [settings, emailLogs, faqs] = await Promise.all([
    getSiteSettings(),
    db.emailLog.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
    db.faqItem.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
  ]);

  return NextResponse.json({ settings, emailLogs, faqs });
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
      },
    });

    const settings = await getSiteSettings();
    return NextResponse.json({ settings });
  } catch (err) {
    console.error("PATCH /api/admin/settings error:", err);
    return NextResponse.json({ error: "Gagal menyimpan pengaturan." }, { status: 400 });
  }
}
