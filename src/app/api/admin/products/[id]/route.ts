import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { encryptSecret } from "@/lib/crypto";
import { db } from "@/lib/db";
import { productSchema } from "@/lib/validators";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = productSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data perubahan tidak valid.", issues: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updated = await db.product.update({
      where: { id },
      data: {
        ...(d.slug !== undefined ? { slug: d.slug } : {}),
        ...(d.name !== undefined ? { name: d.name } : {}),
        ...(d.caseStudySublabel !== undefined ? { caseStudySublabel: d.caseStudySublabel || null } : {}),
        ...(d.category !== undefined ? { category: d.category } : {}),
        ...(d.shortSummary !== undefined ? { shortSummary: d.shortSummary } : {}),
        ...(d.fullDescription !== undefined ? { fullDescription: d.fullDescription } : {}),
        ...(d.features !== undefined ? { featuresJson: JSON.stringify(d.features) } : {}),
        ...(d.modules !== undefined ? { modulesJson: JSON.stringify(d.modules) } : {}),
        ...(d.techStack !== undefined ? { techStackJson: JSON.stringify(d.techStack) } : {}),
        ...(d.serverRequirements !== undefined ? { serverRequirements: d.serverRequirements } : {}),
        ...(d.installEstimate !== undefined ? { installEstimate: d.installEstimate } : {}),
        ...(d.accentToken !== undefined ? { accentToken: d.accentToken } : {}),
        ...(d.bentoSpan !== undefined ? { bentoSpan: d.bentoSpan } : {}),
        ...(d.demoEnabled !== undefined ? { demoEnabled: d.demoEnabled } : {}),
        ...(d.demoUrl !== undefined ? { demoUrl: d.demoUrl } : {}),
        ...(d.demoAccountEmail !== undefined ? { demoAccountEmail: d.demoAccountEmail } : {}),
        ...(d.demoNotes !== undefined ? { demoNotes: d.demoNotes } : {}),
        ...(d.clearDemoPassword
          ? { demoAccountPasswordEnc: "" }
          : d.demoAccountPassword && d.demoAccountPassword.trim().length > 0
          ? { demoAccountPasswordEnc: encryptSecret(d.demoAccountPassword) }
          : {}),
        ...(d.status !== undefined ? { status: d.status } : {}),
        ...(d.sortOrder !== undefined ? { sortOrder: d.sortOrder } : {}),
      },
    });

    const { demoAccountPasswordEnc, ...rest } = updated;
    return NextResponse.json({
      product: { ...rest, demoAccountPasswordConfigured: Boolean(demoAccountPasswordEnc) },
    });
  } catch (err) {
    console.error("PATCH /api/admin/products/[id] error:", err);
    return NextResponse.json({ error: "Gagal memperbarui produk." }, { status: 400 });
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
    await db.product.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/admin/products/[id] error:", err);
    return NextResponse.json({ error: "Gagal menghapus produk." }, { status: 400 });
  }
}
