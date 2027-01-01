import { useState } from "react";
import { Plus, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useApi, useData, errMsg } from "@/lib/api";
import { rp, tgl, today, monthRange, bulan, downloadCSV } from "@/lib/format";
import { PageHeader, Panel, Field, NSelect, NInput, DateRange, FilterBar, DeleteButton, EmptyRow, TableWrap, SaveButton, Kpi, KpiRow, StatusPill, Loading } from "@/components/admin/common";

const CATS = { debit: ["Modal", "Hutang/Pinjaman", "Pendapatan Lain-lain", "Lain-lain"], kredit: ["Pembayaran Hutang", "Prive / Penarikan", "Lain-lain"] };

function CashForm({ onClose, onSaved }) {
  const api = useApi();
  const [f, setF] = useState({ date: today(), type: "debit", category: "Modal", description: "", amount: "" });
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (!f.amount) return toast.error("Nominal wajib diisi");
    setSaving(true);
    try { await api.post("/cash", { ...f, amount: Number(f.amount) }); toast.success("Transaksi kas tersimpan"); onSaved(); }
    catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md" data-testid="cash-dialog">
        <DialogHeader><DialogTitle>Transaksi kas manual</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tanggal"><NInput type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} data-testid="cash-date" /></Field>
          <Field label="Jenis">
            <NSelect value={f.type} onChange={(e) => setF({ ...f, type: e.target.value, category: CATS[e.target.value][0] })} data-testid="cash-type">
              <option value="debit">Kas Masuk (Debet)</option><option value="kredit">Kas Keluar (Kredit)</option>
            </NSelect>
          </Field>
          <Field label="Kategori">
            <NSelect value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} data-testid="cash-category">
              {CATS[f.type].map((c) => <option key={c}>{c}</option>)}
            </NSelect>
          </Field>
          <Field label="Nominal (Rp)"><NInput type="number" min="1" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} data-testid="cash-amount" /></Field>
          <Field label="Keterangan" className="col-span-2"><NInput value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} data-testid="cash-desc" /></Field>
        </div>
        <p className="text-xs text-slate-500">Pengeluaran harian dan pembayaran customer tercatat otomatis dari modulnya masing-masing.</p>
        <DialogFooter><SaveButton saving={saving} onClick={save} data-testid="cash-save">Simpan</SaveButton></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function CashBook() {
  const api = useApi();
  const [m0, m1] = monthRange();
  const [start, setStart] = useState(m0);
  const [end, setEnd] = useState(m1);
  const [type, setType] = useState("");
  const { data, loading, reload } = useData("/cash", { start, end });
  const [form, setForm] = useState(false);
  const del = async (id) => { try { await api.delete(`/cash/${id}`); toast.success("Transaksi dihapus"); reload(); } catch (e) { toast.error(errMsg(e)); } };
  const entries = (data?.entries || []).filter((r) => !type || r.type === type);
  const csv = () => downloadCSV(`buku_kas_${start}_${end}.csv`, ["Tanggal", "Kategori", "Keterangan", "Debet", "Kredit", "Saldo"],
    [["", "", "Saldo awal", "", "", data.opening], ...data.entries.map((r) => [r.date, r.category, r.description, r.type === "debit" ? r.amount : "", r.type === "kredit" ? r.amount : "", r.balance])]);
  return (
    <div data-testid="cashbook-page">
      <PageHeader title="Buku Kas" desc="Seluruh arus kas masuk (Debet) dan keluar (Kredit) dengan saldo berjalan.">
        <Button variant="outline" onClick={csv} disabled={!data} data-testid="cash-export"><Download className="h-4 w-4 mr-1" />Export CSV</Button>
        <Button className="bg-emerald-700 hover:bg-emerald-800" onClick={() => setForm(true)} data-testid="cash-add-btn"><Plus className="h-4 w-4 mr-1" />Transaksi manual</Button>
      </PageHeader>
      <FilterBar>
        <DateRange start={start} end={end} setStart={setStart} setEnd={setEnd} prefix="cash" />
        <Field label="Jenis">
          <NSelect value={type} onChange={(e) => setType(e.target.value)} data-testid="cash-filter-type">
            <option value="">Semua</option><option value="debit">Debet (masuk)</option><option value="kredit">Kredit (keluar)</option>
          </NSelect>
        </Field>
      </FilterBar>
      {loading || !data ? <Loading /> : (
        <>
          <KpiRow>
            <Kpi label="Saldo awal periode" value={rp(data.opening)} testid="cash-opening" />
            <Kpi label="Total debet" value={rp(data.total_debit)} tone="pos" testid="cash-debit" />
            <Kpi label="Total kredit" value={rp(data.total_kredit)} tone="neg" testid="cash-kredit" />
            <Kpi label="Saldo akhir periode" value={rp(data.closing)} testid="cash-closing" />
          </KpiRow>
          <TableWrap className="mb-6">
            <table className="tbl" data-testid="cash-table">
              <thead><tr><th>Tanggal</th><th>Kategori</th><th>Keterangan</th><th className="num">Debet</th><th className="num">Kredit</th><th className="num">Saldo</th><th></th></tr></thead>
              <tbody>
                <tr className="bg-slate-50"><td colSpan={5} className="font-medium">Saldo awal</td><td className="num font-medium">{rp(data.opening)}</td><td /></tr>
                {entries.map((r) => (
                  <tr key={r.id} data-testid="cash-row">
                    <td className="whitespace-nowrap">{tgl(r.date)}</td>
                    <td><StatusPill status={r.type} label={r.category} /></td>
                    <td className="min-w-[200px]">{r.description}</td>
                    <td className="num text-emerald-700">{r.type === "debit" ? rp(r.amount) : ""}</td>
                    <td className="num text-red-700">{r.type === "kredit" ? rp(r.amount) : ""}</td>
                    <td className="num font-medium">{rp(r.balance)}</td>
                    <td>{r.ref_type === "manual" && <DeleteButton onConfirm={() => del(r.id)} testid="cash-delete" />}</td>
                  </tr>
                ))}
                {!entries.length && <EmptyRow colSpan={7} />}
              </tbody>
            </table>
          </TableWrap>
          <Panel className="overflow-auto">
            <div className="px-4 pt-4 pb-2 font-semibold text-slate-900">Rekap saldo per bulan</div>
            <table className="tbl" data-testid="cash-monthly">
              <thead><tr><th>Bulan</th><th className="num">Saldo awal</th><th className="num">Debet</th><th className="num">Kredit</th><th className="num">Saldo akhir</th></tr></thead>
              <tbody>{data.monthly.map((m) => <tr key={m.month}><td>{bulan(m.month)}</td><td className="num">{rp(m.opening)}</td><td className="num">{rp(m.debit)}</td><td className="num">{rp(m.kredit)}</td><td className="num font-medium">{rp(m.closing)}</td></tr>)}</tbody>
            </table>
          </Panel>
        </>
      )}
      {form && <CashForm onClose={() => setForm(false)} onSaved={() => { setForm(false); reload(); }} />}
    </div>
  );
}
