import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [
    totalOrders,
    pendingOrders,
    paidOrders,
    paidRevenueAgg,
    products,
    recentOrders,
    emailStats,
    allOrdersForTrend,
    totalDemoLeads,
  ] = await Promise.all([
    db.order.count(),
    db.order.count({ where: { status: "PENDING" } }),
    db.order.count({ where: { status: "PAID" } }),
    db.order.aggregate({
      where: { status: "PAID" },
      _sum: { totalIdr: true },
    }),
    db.product.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        slug: true,
        name: true,
        demoEnabled: true,
        demoUrl: true,
        demoAdapterType: true,
        status: true,
        sourceFolder: true,
      },
    }),
    db.order.findMany({
      take: 6,
      orderBy: { createdAt: "desc" },
      include: { items: true },
    }),
    db.emailLog.groupBy({
      by: ["status"],
      _count: { id: true },
    }),
    db.order.findMany({
      where: {
        createdAt: { gte: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000) },
      },
      select: {
        createdAt: true,
        status: true,
        totalIdr: true,
      },
    }),
    db.demoLead.count(),
  ]);

  // Build 14-day order trend series
  const trendMap = new Map<string, { date: string; pesanan: number; lunas: number; omzet: number }>();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    const label = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short" }).format(d);
    trendMap.set(key, { date: label, pesanan: 0, lunas: 0, omzet: 0 });
  }
  for (const o of allOrdersForTrend) {
    const key = o.createdAt.toISOString().slice(0, 10);
    const bucket = trendMap.get(key);
    if (bucket) {
      bucket.pesanan += 1;
      if (o.status === "PAID") {
        bucket.lunas += 1;
        bucket.omzet += o.totalIdr;
      }
    }
  }

  return NextResponse.json({
    kpis: {
      totalOrders,
      pendingOrders,
      paidOrders,
      totalRevenueIdr: paidRevenueAgg._sum.totalIdr ?? 0,
      publishedProducts: products.filter((p) => p.status === "PUBLISHED").length,
      activeDemos: products.filter((p) => p.demoEnabled).length,
      totalDemoLeads,
    },
    trend: Array.from(trendMap.values()),
    demoServices: products,
    recentOrders,
    emailStats,
  });
}
