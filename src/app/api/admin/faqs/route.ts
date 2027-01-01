import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { faqSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const faqs = await db.faqItem.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return NextResponse.json({ faqs });
}

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = faqSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data FAQ tidak valid." }, { status: 400 });
    }
    const created = await db.faqItem.create({ data: parsed.data });
    return NextResponse.json({ faq: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/faqs error:", err);
    return NextResponse.json({ error: "Gagal menambahkan FAQ." }, { status: 400 });
  }
}
