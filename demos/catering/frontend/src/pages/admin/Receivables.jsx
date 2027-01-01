import { useState } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useData } from "@/lib/api";
import { rp, tgl } from "@/lib/format";
import { PageHeader, Panel, Kpi, KpiRow, Loading, TableWrap } from "@/components/admin/common";
import { cn } from "@/lib/utils";

function Card({ cid }) {
  const { data, loading } = useData(`/receivables/${cid}`);
  if (loading || !data) return <Loading />;
  return (
    <Panel className="overflow-auto print-area" data-testid="receivable-card">
      <div className="flex items-center justify-between p-4">
        <div>
          <div className="font-semibold text-slate-900">Kartu Piutang — {data.customer.name}</div>
          <div className="text-xs text-slate-500">Invoice (debet) dan pembayaran (kredit) dengan saldo berjalan</div>
        </div>
        <Button variant="outline" size="sm" className="no-print" onClick={() => window.print()} data-testid="receivable-print"><Printer className="h-4 w-4 mr-1" />Cetak</Button>
      </div>
      <table className="tbl">
        <thead><tr><th>Tanggal</th><th>Referensi</th><th>Keterangan</th><th className="num">Tagihan</th><th className="num">Pembayaran</th><th className="num">Sisa piutang</th></tr></thead>
        <tbody>
          {data.entries.map((e, i) => (
            <tr key={i}>
              <td className="whitespace-nowrap">{tgl(e.date)}</td><td className="whitespace-nowrap">{e.ref}</td><td>{e.description}</td>
              <td className="num">{e.debit ? rp(e.debit) : ""}</td><td className="num text-emerald-700">{e.kredit ? rp(e.kredit) : ""}</td><td className="num font-medium">{rp(e.balance)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr><td colSpan={5}>Sisa piutang saat ini</td><td className="num" data-testid="receivable-card-balance">{rp(data.outstanding)}</td></tr></tfoot>
      </table>
    </Panel>
  );
}

export default function Receivables() {
  const { data, loading } = useData("/receivables");
  const [sel, setSel] = useState(null);
  if (loading || !data) return <Loading />;
  const t = data.reduce((a, r) => ({ billed: a.billed + r.billed, paid: a.paid + r.paid, out: a.out + r.outstanding, un: a.un + r.uninvoiced }), { billed: 0, paid: 0, out: 0, un: 0 });
  return (
    <div data-testid="receivables-page">
      <PageHeader title="Kartu Piutang Customer" desc="Total tagihan, pembayaran masuk, dan sisa piutang setiap customer secara real-time." />
      <KpiRow>
        <Kpi label="Total tagihan (invoice)" value={rp(t.billed)} />
        <Kpi label="Total pembayaran masuk" value={rp(t.paid)} tone="pos" />
        <Kpi label="Sisa piutang" value={rp(t.out)} tone="neg" testid="receivable-total" />
        <Kpi label="Pengiriman belum ditagih" value={rp(t.un)} sub="belum menjadi invoice" />
      </KpiRow>
      <TableWrap className="mb-6 no-print">
        <table className="tbl" data-testid="receivable-table">
          <thead><tr><th>Customer</th><th className="num">Total tagihan</th><th className="num">Total bayar</th><th className="num">Sisa piutang</th><th className="num">Invoice terbuka</th><th className="num">Belum ditagih</th></tr></thead>
          <tbody>
            {data.map((r) => (
              <tr key={r.customer_id} onClick={() => setSel(r.customer_id)} className={cn("cursor-pointer", sel === r.customer_id && "[&>td]:bg-emerald-50")} data-testid="receivable-row">
                <td className="font-medium text-emerald-800">{r.name}</td><td className="num">{rp(r.billed)}</td><td className="num">{rp(r.paid)}</td>
                <td className="num font-semibold">{rp(r.outstanding)}</td><td className="num">{r.open_invoices}</td><td className="num text-slate-600">{rp(r.uninvoiced)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
      {sel ? <Card key={sel} cid={sel} /> : <p className="text-sm text-slate-500 no-print">Klik salah satu customer untuk melihat kartu piutangnya.</p>}
    </div>
  );
}
