import { NextResponse } from "next/server";
import { getActiveFaqs, getGlobalPackages, getPublishedProducts, getSiteSettings } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [settings, products, globalPackages, faqs] = await Promise.all([
      getSiteSettings(),
      getPublishedProducts(),
      getGlobalPackages(),
      getActiveFaqs(),
    ]);
    return NextResponse.json({ settings, products, globalPackages, faqs });
  } catch (err) {
    console.error("GET /api/public/catalog error:", err);
    return NextResponse.json({ error: "Gagal memuat katalog produk." }, { status: 500 });
  }
}
