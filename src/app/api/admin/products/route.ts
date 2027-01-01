import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { safeJsonParse } from "@/lib/utils";
import { productSchema } from "@/lib/validators";
import type { ProductModule } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await db.product.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: { _count: { select: { pricingPackages: true } } },
  });

  return NextResponse.json({
    products: rows.map((p) => ({
      ...p,
      features: safeJsonParse<string[]>(p.featuresJson, []),
      modules: safeJsonParse<ProductModule[]>(p.modulesJson, []),
      techStack: safeJsonParse<string[]>(p.techStackJson, []),
    })),
  });
}

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data produk tidak valid.", issues: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const created = await db.product.create({
      data: {
        slug: d.slug,
        name: d.name,
        caseStudySublabel: d.caseStudySublabel || null,
        category: d.category,
        shortSummary: d.shortSummary,
        fullDescription: d.fullDescription,
        featuresJson: JSON.stringify(d.features),
        modulesJson: JSON.stringify(d.modules),
        techStackJson: JSON.stringify(d.techStack),
        serverRequirements: d.serverRequirements,
        installEstimate: d.installEstimate,
        accentToken: d.accentToken,
        bentoSpan: d.bentoSpan,
        demoEnabled: d.demoEnabled,
        demoUrl: d.demoUrl,
        status: d.status,
        sortOrder: d.sortOrder,
      },
    });

    return NextResponse.json({ product: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/products error:", err);
    return NextResponse.json(
      { error: "Gagal membuat produk. Pastikan slug belum digunakan." },
      { status: 400 }
    );
  }
}
