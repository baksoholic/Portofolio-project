import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { pricingPackageSchema } from "@/lib/validators";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = pricingPackageSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data perubahan harga tidak valid.", issues: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updated = await db.pricingPackage.update({
      where: { id },
      data: {
        ...(d.productId !== undefined ? { productId: d.productId || null } : {}),
        ...(d.name !== undefined ? { name: d.name } : {}),
        ...(d.type !== undefined ? { type: d.type } : {}),
        ...(d.description !== undefined ? { description: d.description } : {}),
        ...(d.priceIdr !== undefined ? { priceIdr: d.priceIdr } : {}),
        ...(d.compareAtPrice !== undefined ? { compareAtPrice: d.compareAtPrice } : {}),
        ...(d.isPriceVisible !== undefined ? { isPriceVisible: d.isPriceVisible } : {}),
        ...(d.deliveryEstimate !== undefined ? { deliveryEstimate: d.deliveryEstimate } : {}),
        ...(d.benefits !== undefined ? { benefitsJson: JSON.stringify(d.benefits) } : {}),
        ...(d.isRecommended !== undefined ? { isRecommended: d.isRecommended } : {}),
        ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
        ...(d.sortOrder !== undefined ? { sortOrder: d.sortOrder } : {}),
      },
      include: { product: { select: { id: true, name: true, slug: true } } },
    });

    return NextResponse.json({ package: updated });
  } catch (err) {
    console.error("PATCH /api/admin/pricing/[id] error:", err);
    return NextResponse.json({ error: "Gagal memperbarui paket harga." }, { status: 400 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await context.params;
    await db.pricingPackage.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/admin/pricing/[id] error:", err);
    return NextResponse.json({ error: "Gagal menghapus paket harga." }, { status: 400 });
  }
}
