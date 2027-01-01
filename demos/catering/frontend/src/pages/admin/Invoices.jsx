import { useState } from "react";
import { Link } from "react-router-dom";
import { FileText, Eye, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useApi, useData, errMsg } from "@/lib/api";
import { rp, tgl, today, monthRange, num } from "@/lib/format";
import { PageHeader, Panel, Field, NSelect, NInput, DeleteButton, EmptyRow, TableWrap, SaveButton, StatusPill } from "@/components/admin/common";

function Generator({ customers, onCreated }) {
  const api = useApi();
  const [p0, p1] = monthRange(-1);
  const [f, setF] = useState({ customer_id: "", start: p0, end: p1, issue_date: today(), pph_enabled: true, notes: "" });
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k, v) => { setF({ ...f, [k]: v }); setPreview(null); };
  const check = async () => {
    if (!f.customer_id) return toast.error("Pilih customer terlebih dahulu");
    try { setPreview((await api.get("/invoices/preview", { params: { customer_id: f.customer_id, start: f.start, end: f.end } })).data); } catch (e) { toast.error(errMsg(e)); }
  };
  const create = async () => {
    setBusy(true);
    try {
      const r = await api.post("/invoices", f);
      toast.success(`Invoice ${r.data.number} berhasil dibuat`);
      setPreview(null);
      onCreated(r.data);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const pph = preview && f.pph_enabled ? Math.round(preview.subtotal * preview.pph_rate / 100) : 0;
  return (
    <Panel className="p-5 mb-6" data-testid="invoice-generator">
      <h2 className="font-semibold text-slate-900">Generate invoice otomatis</h2>
      <p className="text-sm text-slate-500">Sistem menarik semua pengiriman tervalidasi yang belum ditagih pada periode terpilih.</p>
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 mt-4 items-end">
        <Field label="Customer" className="col-span-2">
          <NSelect value={f.customer_id} onChange={(e) => set("customer_id", e.target.value)} data-testid="inv-customer">
            <option value="">Pilih customer...</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </NSelect>
        </Field>
        <Field label="Periode awal"><NInput type="date" value={f.start} onChange={(e) => set("start", e.target.value)} data-testid="inv-start" /></Field>
        <Field label="Periode akhir"><NInput type="date" value={f.end} onChange={(e) => set("end", e.target.value)} data-testid="inv-end" /></Field>
        <Field label="Tanggal invoice"><NInput type="date" value={f.issue_date} onChange={(e) => set("issue_date", e.target.value)} data-testid="inv-issue" /></Field>
        <Button variant="outline" onClick={check} data-testid="inv-preview-btn"><Search className="h-4 w-4 mr-1" />Cek data</Button>
      </div>
      <label className="flex items-center gap-2 text-sm mt-3">
        <input type="checkbox" className="h-4 w-4 accent-emerald-700" checked={f.pph_enabled} onChange={(e) => setF({ ...f, pph_enabled: e.target.checked })} data-testid="inv-pph" />
        Potong PPh oleh pembeli (2% dari tagihan)
      </label>
      {preview && (
        <div className="mt-4 bg-slate-50 border border-slate-200 rounded-md p-4 grid sm:grid-cols-5 gap-3 items-center" data-testid="inv-preview">
          <div><div className="text-xs text-slate-500">Pengiriman</div><div className="font-semibold tnum">{preview.count} baris · {num(preview.qty)} porsi</div></div>
          <div><div className="text-xs text-slate-500">Subtotal</div><div className="font-semibold tnum">{rp(preview.subtotal)}</div></div>
          <div><div className="text-xs text-slate-500">PPh {f.pph_enabled ? preview.pph_rate : 0}%</div><div className="font-semibold tnum">-{rp(pph)}</div></div>
          <div><div className="text-xs text-slate-500">Total tagihan</div><div className="font-semibold tnum text-emerald-800" data-testid="inv-preview-total">{rp(preview.subtotal - pph)}</div></div>
          <SaveButton saving={busy} disabled={!preview.count || busy} onClick={create} data-testid="inv-create-btn"><FileText className="h-4 w-4 mr-1" />Buat invoice</SaveButton>
          {preview.pending_count > 0 && <p className="sm:col-span-5 text-xs text-amber-800">{preview.pending_count} pengiriman masih berstatus Menunggu dan tidak ikut ditagih.</p>}
          {!preview.count && <p className="sm:col-span-5 text-sm text-slate-600">Tidak ada pengiriman yang belum ditagih pada periode ini.</p>}
        </div>
      )}
    </Panel>
  );
}

export default function Invoices() {
  const api = useApi();
  const [cid, setCid] = useState("");
  const [status, setStatus] = useState("");
  const { data, reload } = useData("/invoices", { customer_id: cid || undefined, status: status || undefined });
  const { data: customers } = useData("/customers");
  const del = async (id) => { try { await api.delete(`/invoices/${id}`); toast.success("Invoice dihapus, pengiriman kembali belum ditagih"); reload(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <div data-testid="invoices-page">
      <PageHeader title="Invoice Customer" desc="Buat, cetak, dan pantau status pembayaran invoice." />
      <Generator customers={customers || []} onCreated={reload} />
      <div className="flex flex-wrap gap-3 mb-3">
        <NSelect className="w-56" value={cid} onChange={(e) => setCid(e.target.value)} data-testid="inv-filter-customer">
          <option value="">Semua customer</option>
          {(customers || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </NSelect>
        <NSelect className="w-44" value={status} onChange={(e) => setStatus(e.target.value)} data-testid="inv-filter-status">
          <option value="">Semua status</option><option>Belum Lunas</option><option>Sebagian</option><option>Lunas</option>
        </NSelect>
      </div>
      <TableWrap>
        <table className="tbl" data-testid="invoice-table">
          <thead><tr><th>No. Invoice</th><th>Customer</th><th>Periode</th><th>Tgl invoice</th><th className="num">Total</th><th className="num">Dibayar</th><th className="num">Sisa</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {(data || []).map((i) => (
              <tr key={i.id} data-testid="invoice-row">
                <td className="whitespace-nowrap font-medium"><Link to={`/admin/invoice/${i.id}`} className="text-emerald-700 hover:underline">{i.number}</Link></td>
                <td className="min-w-[120px]">{i.customer_name}</td>
                <td className="whitespace-nowrap text-slate-600">{tgl(i.period_start)} – {tgl(i.period_end)}</td>
                <td className="whitespace-nowrap">{tgl(i.issue_date)}</td>
                <td className="num">{rp(i.total)}</td>
                <td className="num">{rp(i.paid)}</td>
                <td className="num font-medium">{rp(i.total - i.paid)}</td>
                <td><StatusPill status={i.status} testid="invoice-status" /></td>
                <td className="whitespace-nowrap">
                  <Button asChild variant="ghost" size="icon" className="h-8 w-8" aria-label="Lihat"><Link to={`/admin/invoice/${i.id}`} data-testid="invoice-view"><Eye className="h-4 w-4" /></Link></Button>
                  {i.paid === 0 && <DeleteButton onConfirm={() => del(i.id)} testid="invoice-delete" desc="Pengiriman di invoice ini akan kembali berstatus belum ditagih." />}
                </td>
              </tr>
            ))}
            {!(data || []).length && <EmptyRow colSpan={9} text="Belum ada invoice." />}
          </tbody>
        </table>
      </TableWrap>
    </div>
  );
}
