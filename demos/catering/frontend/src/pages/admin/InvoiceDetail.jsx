import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Printer, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useData } from "@/lib/api";
import { rp, tgl, num, terbilang } from "@/lib/format";
import { Loading, StatusPill } from "@/components/admin/common";
import { useMe } from "@/components/admin/AdminLayout";

export function Letterhead({ c }) {
  return (
    <div className="flex items-start justify-between gap-4 pb-4 border-b-2 border-emerald-800">
      <div className="flex items-center gap-4">
        <img src="/img/msj-logo.png" alt="NCD Catering" className="h-14 w-auto object-contain shrink-0" />
        <div>
          <div className="text-xl font-bold text-emerald-900 tracking-tight">{c.company_name}</div>
          <div className="text-xs text-slate-600 max-w-md">{c.address}</div>
          <div className="text-xs text-slate-600">Telp. {c.phone} · {c.email}</div>
          {c.npwp && <div className="text-xs text-slate-600">NPWP: {c.npwp}</div>}
        </div>
      </div>
    </div>
  );
}

export default function InvoiceDetail() {
  const { id } = useParams();
  const me = useMe();
  const { data: inv, loading } = useData(`/invoices/${id}`);
  if (loading || !inv) return <Loading />;
  const c = inv.company || {};
  const cust = inv.customer || {};
  return (
    <div data-testid="invoice-detail-page">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 no-print">
        <Button asChild variant="outline"><Link to="/admin/invoice" data-testid="invoice-back"><ArrowLeft className="h-4 w-4 mr-1" />Kembali</Link></Button>
        <div className="flex gap-2">
          {me.perms.includes("payments") && inv.status !== "Lunas" && (
            <Button asChild variant="outline"><Link to={`/admin/pembayaran?invoice=${inv.id}`} data-testid="invoice-pay-btn"><Wallet className="h-4 w-4 mr-1" />Catat pembayaran</Link></Button>
          )}
          <Button className="bg-emerald-700 hover:bg-emerald-800" onClick={() => window.print()} data-testid="invoice-print-btn"><Printer className="h-4 w-4 mr-1" />Cetak / PDF</Button>
        </div>
      </div>
      <div className="print-area bg-white border border-slate-200 rounded-lg p-6 md:p-10 max-w-4xl mx-auto text-slate-900">
        <Letterhead c={c} />
        <div className="flex flex-col sm:flex-row justify-between gap-6 mt-6">
          <div>
            <div className="text-2xl font-bold tracking-wide text-slate-900">INVOICE</div>
            <div className="text-sm mt-1" data-testid="invoice-number">No. {inv.number}</div>
            <div className="mt-2 no-print"><StatusPill status={inv.status} testid="invoice-detail-status" /></div>
          </div>
          <table className="text-sm">
            <tbody>
              <tr><td className="pr-4 text-slate-500">Tanggal</td><td className="font-medium">{tgl(inv.issue_date)}</td></tr>
              <tr><td className="pr-4 text-slate-500">Jatuh tempo</td><td className="font-medium">{tgl(inv.due_date)}</td></tr>
              <tr><td className="pr-4 text-slate-500">Periode</td><td className="font-medium">{tgl(inv.period_start)} – {tgl(inv.period_end)}</td></tr>
            </tbody>
          </table>
        </div>
        <div className="mt-6 text-sm">
          <div className="text-slate-500">Ditagihkan kepada:</div>
          <div className="font-semibold text-base" data-testid="invoice-customer">{cust.name || inv.customer_name}</div>
          <div className="text-slate-600">{cust.address}</div>
          <div className="text-slate-600">Up. {cust.pic} {cust.phone && cust.phone !== "-" ? `(${cust.phone})` : ""}</div>
        </div>
        <table className="tbl mt-6 text-[13px]">
          <thead><tr><th>No</th><th>Tanggal kirim</th><th>Layanan / paket</th><th>Keterangan</th><th className="num">Porsi</th><th className="num">Harga</th><th className="num">Jumlah</th></tr></thead>
          <tbody>
            {inv.rows.map((r, i) => (
              <tr key={r.id}>
                <td>{i + 1}</td><td className="whitespace-nowrap">{tgl(r.date)}</td><td>{r.package}</td><td className="text-slate-600">{r.note || "-"}</td>
                <td className="num">{num(r.qty)}</td><td className="num">{rp(r.price)}</td><td className="num">{rp(r.total)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td colSpan={4}>Total porsi</td><td className="num">{num(inv.rows.reduce((s, r) => s + r.qty, 0))}</td><td className="text-right">Subtotal</td><td className="num" data-testid="invoice-subtotal">{rp(inv.subtotal)}</td></tr>
          </tfoot>
        </table>
        <div className="flex justify-end mt-2">
          <table className="text-sm w-full sm:w-96">
            <tbody>
              <tr><td className="py-1.5 text-slate-600">Subtotal</td><td className="py-1.5 text-right tnum">{rp(inv.subtotal)}</td></tr>
              {inv.pph_enabled && <tr><td className="py-1.5 text-slate-600">PPh {inv.pph_rate}% (dipotong pembeli)</td><td className="py-1.5 text-right tnum" data-testid="invoice-pph">-{rp(inv.pph_amount)}</td></tr>}
              <tr className="border-t-2 border-emerald-800"><td className="py-2 font-bold">Total tagihan</td><td className="py-2 text-right font-bold tnum text-emerald-900 text-base" data-testid="invoice-total">{rp(inv.total)}</td></tr>
              {inv.paid > 0 && <tr><td className="py-1 text-slate-600">Sudah dibayar</td><td className="py-1 text-right tnum">{rp(inv.paid)}</td></tr>}
              {inv.paid > 0 && <tr><td className="py-1 font-semibold">Sisa tagihan</td><td className="py-1 text-right tnum font-semibold">{rp(inv.total - inv.paid)}</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="mt-4 text-sm bg-slate-50 rounded-md p-3"><span className="text-slate-500">Terbilang: </span><i>{terbilang(inv.total)}</i></div>
        <div className="grid sm:grid-cols-2 gap-8 mt-8 text-sm">
          <div>
            <div className="font-semibold mb-1">Pembayaran ditransfer ke:</div>
            {(c.bank_accounts || []).map((b, i) => (
              <div key={i} className="mb-1" data-testid="invoice-bank">{b.bank} · No. Rek {b.number} · a.n. {b.holder}</div>
            ))}
            {inv.notes && <div className="mt-3 text-slate-600">Catatan: {inv.notes}</div>}
          </div>
          <div className="text-center sm:text-right">
            <div>Hormat kami,</div>
            <div className="font-medium">{c.company_name}</div>
            <div className="h-20" />
            <div className="font-semibold underline">{c.director}</div>
            <div className="text-slate-500">Direktur</div>
          </div>
        </div>
        {inv.payments.length > 0 && (
          <div className="mt-8 no-print">
            <div className="font-semibold text-sm mb-2">Riwayat pembayaran</div>
            <table className="tbl">
              <thead><tr><th>Tanggal</th><th>Metode</th><th>Catatan</th><th className="num">Nominal</th></tr></thead>
              <tbody>{inv.payments.map((p) => <tr key={p.id}><td>{tgl(p.date)}</td><td>{p.method}</td><td>{p.note || "-"}</td><td className="num">{rp(p.amount)}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
