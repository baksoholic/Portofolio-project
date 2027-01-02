import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  const slug = (req.nextUrl.searchParams.get("productSlug") || "").trim();

  const rows = await db.demoLead.findMany({
    where: slug && slug !== "all" ? { productSlug: slug } : undefined,
    orderBy: { createdAt: "desc" },
    take: 500,
  });

  const leads = q
    ? rows.filter((r) =>
        [r.fullName, r.email, r.phone, r.organization, r.productName, r.productSlug].some((v) =>
          v.toLowerCase().includes(q)
        )
      )
    : rows;

  return NextResponse.json({ leads, total: leads.length });
}
