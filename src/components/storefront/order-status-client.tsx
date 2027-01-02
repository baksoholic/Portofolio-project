"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FlaskConical,
  Loader2,
  Mail,
  MessageCircle,
  Printer,
  RefreshCw,
  XCircle,
  AlertTriangle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buildWhatsappLink, formatDateId, formatRupiah, ORDER_STATUS_META } from "@/lib/utils";

interface OrderDetailData {
  id: string;
  invoiceNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  organization: string;
  notes: string;
  totalIdr: number;
  status: string;
  paymentProvider: string;
  paymentMethod: string | null;
  paymentUrl: string | null;
  createdAt: string;
  paidAt: string | null;
  items: Array<{
    id: string;
    productName: string;
    packageName: string;
    packageType: string;
    quantity: number;
    unitPriceIdr: number;
    lineTotalIdr: number;
    isCustomQuote: boolean;
  }>;
  emailLogs: Array<{
    id: string;
    templateType: string;
    status: string;
    provider: string;
    createdAt: string;
  }>;
}

interface OrderStatusClientProps {
  initialOrder: OrderDetailData;
  accessToken: string;
  isAuthorized: boolean;
  canSimulateMock: boolean;
  brandName: string;
  domain: string;
  whatsappNumber: string;
}

export function OrderStatusClient({
  initialOrder,
  accessToken,
  isAuthorized,
  canSimulateMock,
  brandName,
  domain,
  whatsappNumber,
}: OrderStatusClientProps) {
  const [order, setOrder] = React.useState(initialOrder);
  const [loadingAction, setLoadingAction] = React.useState<string | null>(null);

  const refreshOrder = React.useCallback(async () => {
    setLoadingAction("refresh");
    try {
      const qs = accessToken ? `?token=${encodeURIComponent(accessToken)}` : "";
      const res = await fetch(
        `/api/public/orders/${encodeURIComponent(order.invoiceNumber)}${qs}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (res.ok && data.order) {
        setOrder(data.order);
      }
    } finally {
      setLoadingAction(null);
    }
  }, [order.invoiceNumber, accessToken]);

  const simulatePayment = async (action: "PAID" | "EXPIRED" | "FAILED") => {
    setLoadingAction(action);
    try {
      const res = await fetch("/api/payments/mock-confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceNumber: order.invoiceNumber,
          token: accessToken || undefined,
          action,
          paymentMethod: "QRIS Sandbox (Mock)",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Simulasi gagal");
      toast.success(`Status diperbarui menjadi ${ORDER_STATUS_META[action]?.label || action} & email dicatat.`);
      await refreshOrder();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal simulasi.");
    } finally {
      setLoadingAction(null);
    }
  };

  const statusMeta = ORDER_STATUS_META[order.status] || {
    label: order.status,
    tone: "pending",
  };

  const StatusIcon =
    order.status === "PAID"
      ? CheckCircle2
      : order.status === "FAILED"
      ? XCircle
      : order.status === "EXPIRED"
      ? AlertTriangle
      : Clock;

  const badgeVariant =
    order.status === "PAID"
      ? "cyan"
      : order.status === "FAILED"
      ? "destructive"
      : order.status === "EXPIRED"
      ? "warning"
      : "default";

  const waMessage = `Halo ${brandName}, saya ingin konfirmasi invoice ${order.invoiceNumber} atas nama ${order.customerName} (${order.organization || "Pribadi"}).`;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
          ← Kembali ke Beranda
        </Link>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={refreshOrder} disabled={loadingAction === "refresh"}>
            <RefreshCw className={`h-3.5 w-3.5 ${loadingAction === "refresh" ? "animate-spin" : ""}`} />
            Segarkan Status
          </Button>
          <Button variant="secondary" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            Cetak / PDF
          </Button>
        </div>
      </div>

      {/* Main Invoice Card */}
      {!isAuthorized && (
        <div className="no-print rounded-xl border border-indigo-500/30 bg-indigo-500/5 px-4 py-3 text-xs text-muted-foreground">
          Demi menjaga privasi data pemesan, sebagian informasi disamarkan. Buka tautan lengkap dari email invoice Anda untuk melihat rincian penuh.
        </div>
      )}

      <article className="rounded-3xl border border-border bg-card overflow-hidden shadow-lg">
        <div className="h-1.5 w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500" />
        <div className="p-6 sm:p-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="font-mono text-xs text-muted-foreground uppercase tracking-wider">
                Invoice Resmi • {domain}
              </p>
              <h1 className="mt-1 font-mono text-2xl font-bold text-foreground sm:text-3xl">
                {order.invoiceNumber}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Dibuat pada {formatDateId(order.createdAt, true)}
              </p>
            </div>
            <Badge variant={badgeVariant} className="self-start px-3 py-1.5 text-sm">
              <StatusIcon className="h-4 w-4" aria-hidden="true" />
              {statusMeta.label}
            </Badge>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 rounded-2xl border border-border bg-background/60 p-5 sm:grid-cols-2">
            <div className="space-y-1 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Ditagihkan Kepada
              </p>
              <p className="font-semibold text-foreground">{order.customerName}</p>
              {order.organization && <p className="text-muted-foreground">{order.organization}</p>}
              <p className="text-muted-foreground">{order.customerEmail}</p>
              <p className="font-mono text-xs text-muted-foreground">{order.customerPhone}</p>
            </div>
            <div className="space-y-1 text-sm sm:text-right">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Info Pembayaran
              </p>
              <p className="text-foreground font-medium uppercase font-mono text-xs">
                Provider: {order.paymentProvider}
              </p>
              {order.paymentMethod && <p className="text-muted-foreground">{order.paymentMethod}</p>}
              {order.paidAt && (
                <p className="text-cyan-700 dark:text-cyan-300 text-xs">
                  Lunas: {formatDateId(order.paidAt, true)}
                </p>
              )}
            </div>
          </div>

          {/* Items */}
          <div className="mt-8 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="py-3 pr-4">Item Layanan</th>
                  <th className="py-3 px-2 text-center">Qty</th>
                  <th className="py-3 pl-4 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {order.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-4 pr-4">
                      <p className="font-semibold text-foreground">{item.packageName}</p>
                      <p className="text-xs text-muted-foreground">{item.productName}</p>
                    </td>
                    <td className="py-4 px-2 text-center font-mono">{item.quantity}</td>
                    <td className="py-4 pl-4 text-right font-mono font-semibold text-foreground whitespace-nowrap">
                      {item.isCustomQuote ? "Penawaran Khusus" : formatRupiah(item.lineTotalIdr)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-border">
                  <td colSpan={2} className="py-5 text-base font-bold text-foreground">
                    Total Tagihan
                  </td>
                  <td className="py-5 text-right font-mono text-2xl font-bold text-indigo-600 dark:text-indigo-300">
                    {order.totalIdr > 0 ? formatRupiah(order.totalIdr) : "Menunggu Penawaran"}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {order.notes && (
            <div className="mt-4 rounded-xl border border-border bg-secondary/40 p-4 text-sm">
              <p className="text-xs font-semibold text-muted-foreground mb-1">Catatan Pemesan</p>
              <p className="text-foreground whitespace-pre-wrap">{order.notes}</p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="mt-8 flex flex-wrap gap-3 no-print">
            {order.status === "PENDING" &&
              order.paymentProvider === "midtrans" &&
              order.paymentUrl?.startsWith("http") && (
                <Button size="lg" asChild>
                  <a href={order.paymentUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4" />
                    Bayar via Midtrans Snap
                  </a>
                </Button>
              )}
            <Button size="lg" variant="outline" asChild>
              <a
                href={buildWhatsappLink(whatsappNumber, waMessage)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle className="h-4 w-4 text-cyan-500" />
                Konfirmasi via WhatsApp
              </a>
            </Button>
          </div>
        </div>
      </article>

      {/* Mock Sandbox Controls */}
      {canSimulateMock && (
        <section className="no-print rounded-2xl border border-amber-500/30 bg-amber-500/5 p-6">
          <div className="flex items-start gap-3">
            <FlaskConical className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex-1">
              <h2 className="font-display text-base font-bold text-foreground">
                Simulasi Pembayaran (Sandbox / Mock Mode)
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Mode ini aktif untuk menguji alur webhook, perubahan status invoice, serta notifikasi email otomatis sebelum menghubungkan kunci produksi Midtrans.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="cyan"
                  disabled={loadingAction !== null || order.status === "PAID"}
                  onClick={() => simulatePayment("PAID")}
                >
                  {loadingAction === "PAID" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Simulasikan Lunas (PAID)
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={loadingAction !== null || order.status === "EXPIRED"}
                  onClick={() => simulatePayment("EXPIRED")}
                >
                  {loadingAction === "EXPIRED" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Simulasikan Kedaluwarsa
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={loadingAction !== null || order.status === "FAILED"}
                  onClick={() => simulatePayment("FAILED")}
                >
                  {loadingAction === "FAILED" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Simulasikan Gagal
                </Button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Email Notification History */}
      {order.emailLogs.length > 0 && (
        <section className="no-print rounded-2xl border border-border bg-card p-6">
          <h2 className="font-display text-base font-bold text-foreground flex items-center gap-2">
            <Mail className="h-4 w-4 text-indigo-500" aria-hidden="true" />
            Riwayat Notifikasi Email
          </h2>
          <ul className="mt-3 space-y-2 text-xs">
            {order.emailLogs.map((log) => (
              <li
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background/60 px-3 py-2"
              >
                <span className="font-mono font-semibold text-foreground">{log.templateType}</span>
                <span className="text-muted-foreground">
                  {log.provider.toUpperCase()} • {log.status} • {formatDateId(log.createdAt, true)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
