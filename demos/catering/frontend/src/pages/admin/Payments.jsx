import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useApi, useData, errMsg } from "@/lib/api";
import { rp, tgl, today, monthRange } from "@/lib/format";
import { PageHeader, Panel, Field, NSelect, NInput, DateRange, DeleteButton, EmptyRow, TableWrap, SaveButton, Kpi, KpiRow } from "@/components/admin/common";

function PaymentForm({ invoices, preselect, onSaved }) {
  const api = useApi();
  const open = invoices.filter((i) => i.status !== "Lunas");
  const init = open.find((i) => i.id === preselect);
  const [f, setF] = useState({ invoice_id: init?.id || "", date: today(), amount: init ? init.total - init.paid : "", method: "Transfer", note: "" });
  const [saving, setSaving] = useState(false);
  const inv = open.find((i) => i.id === f.invoice_id);
  const remaining = inv ? inv.total - inv.paid : 0;
  const save = async () => {
    if (!f.invoice_id || !f.amount) return toast.error("Pilih invoice dan isi nominal pembayaran");
    setSaving(true);
    try {
      await api.post("/payments", { ...f, amount: Number(f.amount) });
      toast.success("Pembayaran tersimpan: piutang berkurang & kas masuk tercatat");
      setF({ ...f, invoice_id: "", amount: "", note: "" });
      onSaved();
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };
  return (
    <Panel className="p-5 mb-6" data-testid="payment-form">
      <h2 className="font-semibold text-slate-900">Catat pembayaran customer</h2>
      <p className="text-sm text-slate-500">Mendukung pelunasan maupun cicilan. Otomatis mengurangi piutang dan menambah Kas Masuk (Debet).</p>
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 mt-4 items-end">
        <Field label="Invoice" className="col-span-2">
          <NSelect value={f.invoice_id} onChange={(e) => { const i = open.find((x) => x.id === e.target.value); setF({ ...f, invoice_id: e.target.value, amount: i ? i.total - i.paid : "" }); }} data-testid="pay-invoice">
            <option value="">Pilih invoice belum lunas...</option>
            {open.map((i) => <option key={i.id} value={i.id}>{i.number} · {i.customer_name} · sisa {rp(i.total - i.paid)}</option>)}
          </NSelect>
        </Field>
        <Field label="Tanggal bayar"><NInput type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} data-testid="pay-date" /></Field>
        <Field label="Nominal (Rp)" hint={inv ? `Sisa: ${rp(remaining)}` : undefined}>
          <NInput type="number" min="1" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} data-testid="pay-amount" />
        </Field>
        <Field label="Metode">
          <NSelect value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })} data-testid="pay-method">
            <option>Transfer</option><option>Tunai</option><option>Giro / Cek</option>
          </NSelect>
        </Field>
        <Field label="Catatan"><NInput value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} data-testid="pay-note" /></Field>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 mt-4">
        {inv ? (
          <div className="flex gap-2 text-sm">
            <button className="px-3 h-8 rounded-full border border-slate-300 hover:bg-slate-50" onClick={() => setF({ ...f, amount: remaining })} data-testid="pay-full">Lunas ({rp(remaining)})</button>
            <button className="px-3 h-8 rounded-full border border-slate-300 hover:bg-slate-50" onClick={() => setF({ ...f, amount: Math.round(remaining / 2) })} data-testid="pay-half">Cicil 50%</button>
          </div>
        ) : <span />}
        <SaveButton saving={saving} onClick={save} data-testid="pay-save">Simpan pembayaran</SaveButton>
      </div>
    </Panel>
  );
}

export default function Payments() {
  const api = useApi();
  const [sp] = useSearchParams();
  const [m0, m1] = monthRange();
  const [start, setStart] = useState(m0);
  const [end, setEnd] = useState(m1);
  const { data, reload } = useData("/payments", { start, end });
  const { data: invoices, reload: reloadInv } = useData("/invoices");
  const rows = data || [];
  const total = useMemo(() => rows.reduce((s, r) => s + r.amount, 0), [rows]);
  const outstanding = (invoices || []).reduce((s, i) => s + i.total - i.paid, 0);
  const refresh = () => { reload(); reloadInv(); };
  const del = async (id) => { try { await api.delete(`/payments/${id}`); toast.success("Pembayaran dihapus"); refresh(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <div data-testid="payments-page">
      <PageHeader title="Pembayaran Customer" desc="Pencatatan dan rekap pembayaran yang terhubung ke invoice, piutang, dan buku kas." />
      {invoices && <PaymentForm key={sp.get("invoice") || "x"} invoices={invoices} preselect={sp.get("invoice")} onSaved={refresh} />}
      <KpiRow cols={3}>
        <Kpi label="Pembayaran diterima (periode)" value={rp(total)} testid="pay-total" />
        <Kpi label="Jumlah transaksi" value={rows.length} />
        <Kpi label="Total sisa piutang" value={rp(outstanding)} testid="pay-outstanding" />
      </KpiRow>
      <div className="grid grid-cols-2 sm:w-96 gap-3 mb-3"><DateRange start={start} end={end} setStart={setStart} setEnd={setEnd} prefix="pay" /></div>
      <TableWrap>
        <table className="tbl" data-testid="payment-table">
          <thead><tr><th>Tanggal</th><th>Customer</th><th>Invoice</th><th>Metode</th><th>Catatan</th><th className="num">Nominal</th><th></th></tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} data-testid="payment-row">
                <td className="whitespace-nowrap">{tgl(p.date)}</td><td>{p.customer_name}</td>
                <td className="whitespace-nowrap"><Link className="text-emerald-700 hover:underline" to={`/admin/invoice/${p.invoice_id}`}>{p.invoice_number}</Link></td>
                <td>{p.method}</td><td className="text-slate-600">{p.note || "-"}</td><td className="num font-medium">{rp(p.amount)}</td>
                <td><DeleteButton onConfirm={() => del(p.id)} testid="payment-delete" desc="Kas masuk terkait akan dihapus dan status invoice dihitung ulang." /></td>
              </tr>
            ))}
            {!rows.length && <EmptyRow colSpan={7} />}
          </tbody>
        </table>
      </TableWrap>
    </div>
  );
}
