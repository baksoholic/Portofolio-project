"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Loader2, Mail, Search, ExternalLink } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateId, formatRupiah, ORDER_STATUS_META } from "@/lib/utils";

interface OrderRow {
  id: string;
  invoiceNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  organization: string;
  totalIdr: number;
  status: string;
  paymentProvider: string;
  createdAt: string;
  items: Array<{ id: string; packageName: string; quantity: number }>;
  emailLogs: Array<{ id: string; templateType: string; status: string }>;
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = React.useState<OrderRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [query, setQuery] = React.useState("");
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (query.trim()) params.set("q", query.trim());
      const res = await fetch(`/api/admin/orders?${params.toString()}`);
      const data = await res.json();
      setOrders(data.orders || []);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, query]);

  React.useEffect(() => {
    load();
  }, [load]);

  const updateStatus = async (id: string, nextStatus: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus, resendEmail: true }),
      });
      if (!res.ok) throw new Error("Gagal mengubah status.");
      toast.success(`Status diubah ke ${ORDER_STATUS_META[nextStatus]?.label || nextStatus} & email dikirim.`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal update.");
    } finally {
      setBusyId(null);
    }
  };

  const resendEmail = async (id: string, invoice: string) => {
    setBusyId(`mail-${id}`);
    try {
      const res = await fetch(`/api/admin/orders/${id}/resend-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal kirim email.");
      toast.success(`Email notifikasi ${invoice} dikirim ulang (${data.emailLog?.status}).`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal kirim.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminShell
      title="Manajemen Pesanan & Pembayaran"
      subtitle="Filter invoice, perbarui status manual, dan kirim ulang notifikasi email."
    >
      <div className="mb-6 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cari nomor invoice, nama, email, atau instansi..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="sm:w-52">
            <SelectValue placeholder="Filter Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Semua Status</SelectItem>
            <SelectItem value="PENDING">Menunggu Pembayaran</SelectItem>
            <SelectItem value="PAID">Lunas (PAID)</SelectItem>
            <SelectItem value="EXPIRED">Kedaluwarsa</SelectItem>
            <SelectItem value="FAILED">Gagal</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center text-muted-foreground gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" /> Memuat pesanan...
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border py-14 text-center text-sm text-muted-foreground">
          Tidak ada pesanan yang cocok dengan filter.
        </div>
      ) : (
        <Table label="Daftar pesanan">
          <TableHeader>
            <TableRow>
              <TableHead>Invoice</TableHead>
              <TableHead>Pemesan</TableHead>
              <TableHead>Item</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Aksi Email</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.map((ord) => (
              <TableRow key={ord.id}>
                <TableCell className="whitespace-nowrap">
                  <Link
                    href={`/order/${ord.invoiceNumber}`}
                    className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-indigo-500 hover:underline"
                  >
                    {ord.invoiceNumber}
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                  <div className="text-[11px] text-muted-foreground">
                    {formatDateId(ord.createdAt, true)}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="font-medium text-foreground">{ord.customerName}</div>
                  <div className="text-xs text-muted-foreground">{ord.customerEmail}</div>
                  {ord.organization && (
                    <div className="text-[11px] text-muted-foreground">{ord.organization}</div>
                  )}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground max-w-xs">
                  {ord.items.map((i) => `${i.packageName} (x${i.quantity})`).join(", ")}
                </TableCell>
                <TableCell className="text-right font-mono text-xs font-semibold whitespace-nowrap">
                  {ord.totalIdr > 0 ? formatRupiah(ord.totalIdr) : "Penawaran"}
                </TableCell>
                <TableCell>
                  <Select
                    value={ord.status}
                    disabled={busyId === ord.id}
                    onValueChange={(v) => updateStatus(ord.id, v)}
                  >
                    <SelectTrigger className="h-8 w-40 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PENDING">PENDING</SelectItem>
                      <SelectItem value="PAID">PAID (Lunas)</SelectItem>
                      <SelectItem value="EXPIRED">EXPIRED</SelectItem>
                      <SelectItem value="FAILED">FAILED</SelectItem>
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-2">
                    <Badge variant="outline" className="text-[10px]">
                      {ord.emailLogs.length} log
                    </Badge>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === `mail-${ord.id}`}
                      onClick={() => resendEmail(ord.id, ord.invoiceNumber)}
                    >
                      {busyId === `mail-${ord.id}` ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Mail className="h-3.5 w-3.5" />
                      )}
                      Kirim Ulang
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </AdminShell>
  );
}
