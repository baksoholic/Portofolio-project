import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { faqSchema } from "@/lib/validators";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = faqSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data FAQ tidak valid." }, { status: 400 });
    }
    const updated = await db.faqItem.update({
      where: { id },
      data: parsed.data,
    });
    return NextResponse.json({ faq: updated });
  } catch (err) {
    console.error("PATCH /api/admin/faqs/[id] error:", err);
    return NextResponse.json({ error: "Gagal memperbarui FAQ." }, { status: 400 });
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
    await db.faqItem.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/admin/faqs/[id] error:", err);
    return NextResponse.json({ error: "Gagal menghapus FAQ." }, { status: 400 });
  }
}
