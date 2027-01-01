import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { safeJsonParse } from "@/lib/utils";
import { pricingPackageSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [packages, products] = await Promise.all([
    db.pricingPackage.findMany({
      orderBy: [{ productId: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
      include: { product: { select: { id: true, name: true, slug: true } } },
    }),
    db.product.findMany({
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true, slug: true },
    }),
  ]);

  return NextResponse.json({
    packages: packages.map((pkg) => ({
      ...pkg,
      benefits: safeJsonParse<string[]>(pkg.benefitsJson, []),
    })),
    products,
  });
}

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = pricingPackageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data paket harga tidak valid.", issues: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const created = await db.pricingPackage.create({
      data: {
        productId: d.productId || null,
        name: d.name,
        type: d.type,
        description: d.description,
        priceIdr: d.priceIdr,
        compareAtPrice: d.compareAtPrice ?? null,
        isPriceVisible: d.isPriceVisible,
        deliveryEstimate: d.deliveryEstimate,
        benefitsJson: JSON.stringify(d.benefits),
        isRecommended: d.isRecommended,
        isActive: d.isActive,
        sortOrder: d.sortOrder,
      },
      include: { product: { select: { id: true, name: true, slug: true } } },
    });

    return NextResponse.json(
      { package: { ...created, benefits: d.benefits } },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/admin/pricing error:", err);
    return NextResponse.json({ error: "Gagal menambahkan paket harga." }, { status: 400 });
  }
}
