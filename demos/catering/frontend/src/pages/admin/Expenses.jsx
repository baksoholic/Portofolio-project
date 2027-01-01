import { useMemo, useRef, useState } from "react";
import { Plus, Pencil, ExternalLink, Download, Camera, Upload, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useApi, useData, errMsg } from "@/lib/api";
import { rp, tgl, today, monthRange, downloadCSV } from "@/lib/format";
import { PageHeader, Field, NSelect, NInput, DateRange, FilterBar, DeleteButton, EmptyRow, TableWrap, SaveButton, Kpi, KpiRow } from "@/components/admin/common";

const empty = () => ({ date: today(), main_category: "Belanja Bahan", sub_category: "", amount: "", note: "", proof_url: "", to_logistics: false, item_id: "", qty: "" });

function ExpenseForm({ open, onClose, initial, cats, items, onSaved }) {
  const api = useApi();
  const [f, setF] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const cameraRef = useRef(null);
  const fileRef = useRef(null);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const subs = cats.filter((c) => c.type === f.main_category);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return toast.error("Ukuran file maksimal 10 MB");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await api.post("/expenses/upload-proof", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      set("proof_url", res.data.url);
      toast.success("Bukti transaksi berhasil diunggah ke Google Drive");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setUploading(false);
    }
  };
  const save = async () => {
    if (!f.sub_category || !f.amount) return toast.error("Sub-kategori dan nominal wajib diisi");
    setSaving(true);
    const body = { ...f, amount: Number(f.amount), qty: f.qty ? Number(f.qty) : null, item_id: f.item_id || null,
      to_logistics: f.main_category === "Belanja Bahan" && f.to_logistics };
    try {
      if (f.id) await api.put(`/expenses/${f.id}`, body); else await api.post("/expenses", body);
      toast.success("Pengeluaran tersimpan dan tercatat di Buku Kas");
      onSaved();
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto" data-testid="expense-dialog">
        <DialogHeader><DialogTitle>{f.id ? "Ubah pengeluaran" : "Input pengeluaran / belanja"}</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tanggal"><NInput type="date" value={f.date} onChange={(e) => set("date", e.target.value)} data-testid="expense-date" /></Field>
          <Field label="Kategori utama">
            <NSelect value={f.main_category} onChange={(e) => setF({ ...f, main_category: e.target.value, sub_category: "", to_logistics: false })} data-testid="expense-main">
              <option>Belanja Bahan</option><option>Operasional</option>
            </NSelect>
          </Field>
          <Field label="Sub-kategori">
            <NSelect value={f.sub_category} onChange={(e) => set("sub_category", e.target.value)} data-testid="expense-sub">
              <option value="">Pilih...</option>
              {subs.map((c) => <option key={c.id}>{c.name}</option>)}
            </NSelect>
          </Field>
          <Field label="Nominal biaya (Rp)"><NInput type="number" min="0" inputMode="numeric" value={f.amount} onChange={(e) => set("amount", e.target.value)} data-testid="expense-amount" /></Field>
          <Field label="Keterangan / catatan" className="col-span-2"><NInput value={f.note} onChange={(e) => set("note", e.target.value)} placeholder="cth. Beras 50 kg Toko Sumber Rejeki" data-testid="expense-note" /></Field>
          <Field label="Bukti transaksi (struk/nota)" className="col-span-2" hint="Foto langsung dari kamera HP, upload file, atau tempel tautan Google Drive">
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                <input
                  ref={cameraRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={handleUpload}
                />
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={handleUpload}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={uploading}
                  onClick={() => cameraRef.current?.click()}
                  data-testid="expense-camera-btn"
                >
                  {uploading ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Camera className="h-4 w-4 mr-1" />}
                  Ambil Foto
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  data-testid="expense-upload-btn"
                >
                  {uploading ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Upload className="h-4 w-4 mr-1" />}
                  Upload ke Google Drive
                </Button>
                {f.proof_url && (
                  <a
                    href={f.proof_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 h-8 rounded-md text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Lihat bukti
                  </a>
                )}
              </div>
              <NInput type="url" value={f.proof_url} onChange={(e) => set("proof_url", e.target.value)} placeholder="https://drive.google.com/..." data-testid="expense-proof" />
            </div>
          </Field>
          {f.main_category === "Belanja Bahan" && (
            <label className="col-span-2 flex items-center gap-2 text-sm font-medium text-slate-700 bg-emerald-50 rounded-md p-3">
              <input type="checkbox" className="h-4 w-4 accent-emerald-700" checked={f.to_logistics} onChange={(e) => set("to_logistics", e.target.checked)} data-testid="expense-to-logistics" />
              Masukkan ke Logistik Masuk (tambah stok)
            </label>
          )}
          {f.main_category === "Belanja Bahan" && f.to_logistics && (
            <>
              <Field label="Barang logistik">
                <NSelect value={f.item_id} onChange={(e) => set("item_id", e.target.value)} data-testid="expense-item">
                  <option value="">Pilih barang...</option>
                  {items.map((i) => <option key={i.id} value={i.id}>{i.code} - {i.name}</option>)}
                </NSelect>
              </Field>
              <Field label={`Jumlah (${items.find((i) => i.id === f.item_id)?.unit || "satuan"})`}>
                <NInput type="number" step="0.01" min="0" value={f.qty} onChange={(e) => set("qty", e.target.value)} data-testid="expense-qty" />
              </Field>
            </>
          )}
        </div>
        <DialogFooter><SaveButton saving={saving} onClick={save} data-testid="expense-save">Simpan</SaveButton></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function Expenses() {
  const api = useApi();
  const [m0, m1] = monthRange();
  const [start, setStart] = useState(m0);
  const [end, setEnd] = useState(m1);
  const [main, setMain] = useState("");
  const [sub, setSub] = useState("");
  const { data, reload } = useData("/expenses", { start, end, main: main || undefined, sub: sub || undefined });
  const { data: cats } = useData("/categories");
  const { data: items } = useData("/items");
  const [form, setForm] = useState(null);
  const rows = data || [];
  const totals = useMemo(() => ({
    all: rows.reduce((s, r) => s + r.amount, 0),
    bahan: rows.filter((r) => r.main_category === "Belanja Bahan").reduce((s, r) => s + r.amount, 0),
  }), [rows]);
  const del = async (id) => { try { await api.delete(`/expenses/${id}`); toast.success("Data dihapus"); reload(); } catch (e) { toast.error(errMsg(e)); } };
  const csv = () => downloadCSV(`pengeluaran_${start}_${end}.csv`, ["Tanggal", "Kategori", "Sub-kategori", "Keterangan", "Logistik", "Bukti", "Nominal"],
    rows.map((r) => [r.date, r.main_category, r.sub_category, r.note, r.item_label, r.proof_url, r.amount]));
  return (
    <div data-testid="expenses-page">
      <PageHeader title="Pengeluaran / Belanja Harian" desc="Setiap pengeluaran otomatis tercatat sebagai Kas Keluar (Kredit).">
        <Button variant="outline" onClick={csv} data-testid="expense-export"><Download className="h-4 w-4 mr-1" />Export CSV</Button>
        <Button className="bg-emerald-700 hover:bg-emerald-800" onClick={() => setForm(empty())} data-testid="expense-add-btn"><Plus className="h-4 w-4 mr-1" />Input pengeluaran</Button>
      </PageHeader>
      <FilterBar>
        <DateRange start={start} end={end} setStart={setStart} setEnd={setEnd} />
        <Field label="Kategori utama">
          <NSelect value={main} onChange={(e) => { setMain(e.target.value); setSub(""); }} data-testid="filter-main">
            <option value="">Semua</option><option>Belanja Bahan</option><option>Operasional</option>
          </NSelect>
        </Field>
        <Field label="Sub-kategori">
          <NSelect value={sub} onChange={(e) => setSub(e.target.value)} data-testid="filter-sub">
            <option value="">Semua</option>
            {(cats || []).filter((c) => !main || c.type === main).map((c) => <option key={c.id}>{c.name}</option>)}
          </NSelect>
        </Field>
      </FilterBar>
      <KpiRow cols={3}>
        <Kpi label="Total pengeluaran" value={rp(totals.all)} testid="expense-total" />
        <Kpi label="Belanja bahan" value={rp(totals.bahan)} />
        <Kpi label="Operasional" value={rp(totals.all - totals.bahan)} />
      </KpiRow>
      <TableWrap>
        <table className="tbl" data-testid="expense-table">
          <thead><tr><th>Tanggal</th><th>Kategori</th><th>Keterangan</th><th>Logistik</th><th>Bukti</th><th className="num">Nominal</th><th></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} data-testid="expense-row">
                <td className="whitespace-nowrap">{tgl(r.date)}</td>
                <td><div className="font-medium">{r.sub_category}</div><div className="text-xs text-slate-500">{r.main_category}</div></td>
                <td className="min-w-[180px]">{r.note || "-"}</td>
                <td className="text-xs text-slate-600 min-w-[140px]">{r.item_label || "-"}</td>
                <td>{r.proof_url ? <a href={r.proof_url} target="_blank" rel="noreferrer" className="text-emerald-700 inline-flex items-center gap-1 text-xs"><ExternalLink className="h-3.5 w-3.5" />Lihat</a> : "-"}</td>
                <td className="num font-medium">{rp(r.amount)}</td>
                <td className="whitespace-nowrap">
                  <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Ubah" data-testid="expense-edit"
                    onClick={() => setForm({ ...r, to_logistics: !!r.item_id, item_id: r.item_id || "", qty: r.qty ?? "" })}><Pencil className="h-4 w-4" /></Button>
                  <DeleteButton onConfirm={() => del(r.id)} testid="expense-delete" desc="Transaksi kas dan stok logistik terkait juga akan dihapus." />
                </td>
              </tr>
            ))}
            {!rows.length && <EmptyRow colSpan={7} />}
          </tbody>
        </table>
      </TableWrap>
      {form && <ExpenseForm key={form.id || "new"} open onClose={() => setForm(null)} initial={form} cats={cats || []} items={items || []} onSaved={() => { setForm(null); reload(); }} />}
    </div>
  );
}
