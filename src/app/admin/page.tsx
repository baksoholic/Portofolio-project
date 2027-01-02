"use client";

import * as React from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Layers,
  Receipt,
  Wallet,
  Loader2,
  Activity,
} from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { formatDateId, formatRupiah, ORDER_STATUS_META } from "@/lib/utils";

interface DashboardData {
  kpis: {
    totalOrders: number;
    pendingOrders: number;
    paidOrders: number;
    totalRevenueIdr: number;
    publishedProducts: number;
    activeDemos: number;
    totalDemoLeads?: number;
  };
  trend: Array<{ date: string; pesanan: number; lunas: number; omzet: number }>;
  demoServices: Array<{
    id: string;
    slug: string;
    name: string;
    demoEnabled: boolean;
    demoUrl: string;
    demoAdapterType: string;
    status: string;
    sourceFolder: string | null;
  }>;
  recentOrders: Array<{
    id: string;
    invoiceNumber: string;
    customerName: string;
    totalIdr: number;
    status: string;
    createdAt: string;
  }>;
}

export default function AdminDashboardPage() {
  const [data, setData] = React.useState<DashboardData | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    fetch("/api/admin/dashboard")
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AdminShell
      title="Ringkasan Dashboard"
      subtitle="Pantau performa pesanan, omzet lunas, dan kesehatan layanan demo bundle."
    >
      {loading || !data ? (
        <div className="flex items-center justify-center py-24 text-muted-foreground gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          Memuat metrik dashboard...
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center justify-between">
                  <span>Total Pesanan</span>
                  <Receipt className="h-4 w-4 text-indigo-500" />
                </CardDescription>
                <CardTitle className="font-mono text-3xl">{data.kpis.totalOrders}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {data.kpis.paidOrders} transaksi lunas
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center justify-between">
                  <span>Omzet Lunas</span>
                  <Wallet className="h-4 w-4 text-cyan-500" />
                </CardDescription>
                <CardTitle className="font-mono text-2xl sm:text-3xl">
                  {formatRupiah(data.kpis.totalRevenueIdr)}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Akumulasi pesanan status PAID
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center justify-between">
                  <span>Menunggu Bayar</span>
                  <Clock className="h-4 w-4 text-amber-500" />
                </CardDescription>
                <CardTitle className="font-mono text-3xl">{data.kpis.pendingOrders}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Status PENDING / menunggu konfirmasi
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center justify-between">
                  <span>Demo Bundle Aktif</span>
                  <Layers className="h-4 w-4 text-violet-500" />
                </CardDescription>
                <CardTitle className="font-mono text-3xl">
                  {data.kpis.activeDemos}/{data.demoServices.length}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground flex items-center justify-between gap-2">
                <span>{data.kpis.publishedProducts} produk terbit</span>
                <Link href="/admin/demo-leads" className="text-cyan-600 dark:text-cyan-400 font-medium hover:underline">
                  {data.kpis.totalDemoLeads ?? 0} leads demo →
                </Link>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Recharts Trend */}
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>Tren Pesanan 14 Hari Terakhir</CardTitle>
                <CardDescription>Perbandingan total pesanan masuk dan transaksi lunas.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.trend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <defs>
                        <linearGradient id="gradPesanan" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366F1" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="#6366F1" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="gradLunas" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="#06B6D4" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#A1A1AA" }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#A1A1AA" }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#111114",
                          border: "1px solid rgba(255,255,255,0.12)",
                          borderRadius: 12,
                          color: "#F4F4F5",
                          fontSize: 12,
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="pesanan"
                        name="Total Pesanan"
                        stroke="#6366F1"
                        strokeWidth={2}
                        fill="url(#gradPesanan)"
                      />
                      <Area
                        type="monotone"
                        dataKey="lunas"
                        name="Lunas"
                        stroke="#06B6D4"
                        strokeWidth={2}
                        fill="url(#gradLunas)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Health of 7 Demo Services */}
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-cyan-500" />
                  Status Demo Bundle
                </CardTitle>
                <CardDescription>Ketersediaan sandbox terisolasi di /demo/&lt;slug&gt;.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {data.demoServices.map((svc) => (
                  <div
                    key={svc.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground truncate">{svc.slug}</p>
                      <p className="font-mono text-[10px] text-muted-foreground truncate">
                        {svc.sourceFolder || "custom"} • {svc.demoAdapterType}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant={svc.demoEnabled ? "cyan" : "outline"}>
                        <CheckCircle2 className="h-3 w-3" />
                        {svc.demoEnabled ? "Aktif" : "Nonaktif"}
                      </Badge>
                      <Link
                        href={svc.demoUrl}
                        aria-label={`Buka demo ${svc.slug}`}
                        className="rounded-lg p-1 text-muted-foreground hover:text-foreground"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Recent Orders */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle>Pesanan Terbaru</CardTitle>
                <CardDescription>6 invoice terakhir yang masuk ke sistem.</CardDescription>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href="/admin/orders">Kelola Semua</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {data.recentOrders.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  Belum ada pesanan masuk. Coba buat transaksi uji coba melalui halaman Checkout.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                        <th className="py-2.5 pr-4">Invoice</th>
                        <th className="py-2.5 px-3">Pemesan</th>
                        <th className="py-2.5 px-3">Tanggal</th>
                        <th className="py-2.5 px-3 text-right">Total</th>
                        <th className="py-2.5 pl-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {data.recentOrders.map((ord) => (
                        <tr key={ord.id}>
                          <td className="py-3 pr-4 font-mono text-xs font-semibold">
                            <Link href={`/order/${ord.invoiceNumber}`} className="text-indigo-500 hover:underline">
                              {ord.invoiceNumber}
                            </Link>
                          </td>
                          <td className="py-3 px-3">{ord.customerName}</td>
                          <td className="py-3 px-3 text-xs text-muted-foreground">
                            {formatDateId(ord.createdAt, true)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-xs">
                            {ord.totalIdr > 0 ? formatRupiah(ord.totalIdr) : "Penawaran"}
                          </td>
                          <td className="py-3 pl-3 text-right">
                            <Badge variant={ord.status === "PAID" ? "cyan" : ord.status === "FAILED" ? "destructive" : "default"}>
                              {ORDER_STATUS_META[ord.status]?.label || ord.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </AdminShell>
  );
}
