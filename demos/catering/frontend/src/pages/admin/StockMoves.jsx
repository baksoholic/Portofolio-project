import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useApi, useData, errMsg } from "@/lib/api";
import { tgl, today, num, monthRange } from "@/lib/format";
import { PageHeader, Field, NSelect, NInput, DateRange, FilterBar, DeleteButton, EmptyRow, TableWrap, SaveButton, StatusPill } from "@/components/admin/common";
import { useMe } from "@/components/admin/AdminLayout";

function MoveForm({ items, onClose, onSaved }) {
  const api = useApi();
  const [f, setF] = useState({ date: today(), type: "keluar", item_id: "", qty: "", note: "Pemakaian dapur harian" });
  const [saving, setSaving] = useState(false);
  const item = items.find((i) => i.id === f.item_id);
  const save = async () => {
    if (!f.item_id || !f.qty) return toast.error("Pilih barang dan isi jumlah");
    setSaving(true);
    try { await api.post("/stock-moves", { ...f, qty: Number(f.qty) }); toast.success("Mutasi logistik tersimpan"); onSaved(); }
    catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md" data-testid="move-dialog">
        <DialogHeader><DialogTitle>Catat logistik masuk / keluar</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tanggal"><NInput type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} data-testid="move-date" /></Field>
          <Field label="Jenis">
            <NSelect value={f.type} onChange={(e) => setF({ ...f, type: e.target.value, note: e.target.value === "masuk" ? "Penerimaan barang" : "Pemakaian dapur harian" })} data-testid="move-type">
              <option value="keluar">Logistik Keluar (pemakaian)</option><option value="masuk">Logistik Masuk (manual)</option>
            </NSelect>
          </Field>
          <Field label="Barang" className="col-span-2">
            <NSelect value={f.item_id} onChange={(e) => setF({ ...f, item_id: e.target.value })} data-testid="move-item">
              <option value="">Pilih barang...</option>
              {items.map((i) => <option key={i.id} value={i.id}>{i.code} - {i.name} (stok {num(i.stock)} {i.unit})</option>)}
            </NSelect>
          </Field>
          <Field label={`Jumlah (${item?.unit || "satuan"})`}><NInput type="number" step="0.01" min="0" value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} data-testid="move-qty" /></Field>
          <Field label="Keterangan"><NInput value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} data-testid="move-note" /></Field>
        </div>
        <DialogFooter><SaveButton saving={saving} onClick={save} data-testid="move-save">Simpan</SaveButton></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function StockMoves() {
  const api = useApi();
  const me = useMe();
  const canEdit = me.perms.includes("logistics");
  const t = today();
  const [start, setStart] = useState(monthRange()[0]);
  const [end, setEnd] = useState(t);
  const [type, setType] = useState("");
  const [itemId, setItemId] = useState("");
  const { data, reload } = useData("/stock-moves", { start, end, type: type || undefined, item_id: itemId || undefined });
  const { data: items, reload: reloadItems } = useData("/items");
  const [form, setForm] = useState(false);
  const rows = data || [];
  const del = async (id) => { try { await api.delete(`/stock-moves/${id}`); toast.success("Mutasi dihapus"); reload(); reloadItems(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <div data-testid="stockmoves-page">
      <PageHeader title="Logistik Masuk & Keluar" desc="Logistik masuk dari belanja harian tercatat otomatis; pemakaian dapur dicatat sebagai logistik keluar.">
        {canEdit && <Button className="bg-emerald-700 hover:bg-emerald-800" onClick={() => setForm(true)} data-testid="move-add-btn"><Plus className="h-4 w-4 mr-1" />Catat mutasi</Button>}
      </PageHeader>
      <FilterBar>
        <DateRange start={start} end={end} setStart={setStart} setEnd={setEnd} prefix="move" />
        <Field label="Jenis">
          <NSelect value={type} onChange={(e) => setType(e.target.value)} data-testid="move-filter-type">
            <option value="">Semua</option><option value="masuk">Masuk</option><option value="keluar">Keluar</option><option value="penyesuaian">Penyesuaian</option>
          </NSelect>
        </Field>
        <Field label="Barang">
          <NSelect value={itemId} onChange={(e) => setItemId(e.target.value)} data-testid="move-filter-item">
            <option value="">Semua barang</option>
            {(items || []).map((i) => <option key={i.id} value={i.id}>{i.code} - {i.name}</option>)}
          </NSelect>
        </Field>
      </FilterBar>
      <TableWrap>
        <table className="tbl" data-testid="move-table">
          <thead><tr><th>Tanggal</th><th>Jenis</th><th>Kode</th><th>Nama barang</th><th className="num">Jumlah</th><th>Satuan</th><th>Keterangan</th><th></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} data-testid="move-row">
                <td className="whitespace-nowrap">{tgl(r.date)}</td><td><StatusPill status={r.type} label={r.type === "masuk" ? "Masuk" : r.type === "keluar" ? "Keluar" : "Penyesuaian"} /></td>
                <td className="whitespace-nowrap">{r.code}</td><td>{r.name}</td>
                <td className="num font-medium">{r.delta > 0 ? "+" : ""}{num(r.delta)}</td><td>{r.unit}</td><td className="text-slate-600 min-w-[160px]">{r.note}</td>
                <td>{canEdit && r.ref_type === "manual" && <DeleteButton onConfirm={() => del(r.id)} testid="move-delete" />}</td>
              </tr>
            ))}
            {!rows.length && <EmptyRow colSpan={8} />}
          </tbody>
        </table>
      </TableWrap>
      {form && <MoveForm items={items || []} onClose={() => setForm(false)} onSaved={() => { setForm(false); reload(); reloadItems(); }} />}
    </div>
  );
}
