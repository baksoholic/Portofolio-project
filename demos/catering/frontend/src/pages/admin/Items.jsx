import { useState } from "react";
import { Plus, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useApi, useData, errMsg } from "@/lib/api";
import { num, rp } from "@/lib/format";
import { PageHeader, Field, NInput, NSelect, DeleteButton, EmptyRow, TableWrap, SaveButton } from "@/components/admin/common";
import { useMe } from "@/components/admin/AdminLayout";

const UNITS = ["kg", "krg", "liter", "pcs", "ikat", "dus", "tabung"];

function ItemForm({ initial, onClose, onSaved }) {
  const api = useApi();
  const [f, setF] = useState(initial);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (!f.code || !f.name) return toast.error("Kode dan nama barang wajib diisi");
    setSaving(true);
    try {
      if (f.id) await api.put(`/items/${f.id}`, { ...f, unit_price: Number(f.unit_price) || 0 });
      else await api.post("/items", { ...f, unit_price: Number(f.unit_price) || 0 });
      toast.success("Barang tersimpan");
      onSaved();
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md" data-testid="item-dialog">
        <DialogHeader><DialogTitle>{f.id ? "Ubah barang" : "Tambah barang logistik"}</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Kode barang"><NInput value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} placeholder="013BDP" data-testid="item-code" /></Field>
          <Field label="Satuan">
            <NSelect value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} data-testid="item-unit">
              {UNITS.map((u) => <option key={u}>{u}</option>)}
            </NSelect>
          </Field>
          <Field label="Nama barang" className="col-span-2"><NInput value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="BERAS RP" data-testid="item-name" /></Field>
          <Field label="Kategori"><NInput value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} placeholder="Bahan Pokok / Lauk / Bumbu" data-testid="item-category" /></Field>
          <Field label="Harga satuan (Rp)"><NInput type="number" min="0" value={f.unit_price ?? 0} onChange={(e) => setF({ ...f, unit_price: e.target.value })} placeholder="0" data-testid="item-price" /></Field>
        </div>
        <DialogFooter><SaveButton saving={saving} onClick={save} data-testid="item-save">Simpan</SaveButton></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function Items() {
  const api = useApi();
  const me = useMe();
  const canEdit = me.perms.includes("logistics");
  const { data, reload } = useData("/items");
  const [form, setForm] = useState(null);
  const [q, setQ] = useState("");
  const rows = (data || []).filter((i) => !q || `${i.code} ${i.name} ${i.category}`.toLowerCase().includes(q.toLowerCase()));
  const del = async (id) => { try { await api.delete(`/items/${id}`); toast.success("Barang dihapus"); reload(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <div data-testid="items-page">
      <PageHeader title="Master Barang Logistik" desc="Kode, nama, satuan, kategori, dan stok sistem saat ini.">
        {canEdit && <Button className="bg-emerald-700 hover:bg-emerald-800" onClick={() => setForm({ code: "", name: "", unit: "kg", category: "", unit_price: 0 })} data-testid="item-add-btn"><Plus className="h-4 w-4 mr-1" />Tambah barang</Button>}
      </PageHeader>
      <NInput className="mb-3 sm:w-72" placeholder="Cari kode / nama barang..." value={q} onChange={(e) => setQ(e.target.value)} data-testid="item-search" />
      <TableWrap>
        <table className="tbl" data-testid="item-table">
          <thead><tr><th>Kode</th><th>Nama barang</th><th>Kategori</th><th>Satuan</th><th className="num">Harga acuan</th><th className="num">Stok sistem</th><th></th></tr></thead>
          <tbody>
            {rows.map((i) => (
              <tr key={i.id} data-testid="item-row">
                <td className="font-medium whitespace-nowrap">{i.code}</td><td>{i.name}</td><td className="text-slate-600">{i.category || "-"}</td><td>{i.unit}</td>
                <td className="num text-slate-600">{i.unit_price ? rp(i.unit_price) : "-"}</td>
                <td className={`num font-medium ${i.stock < 0 ? "text-red-700" : ""}`}>{num(i.stock)}</td>
                <td className="whitespace-nowrap">
                  {canEdit && <>
                    <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Ubah" onClick={() => setForm(i)} data-testid="item-edit"><Pencil className="h-4 w-4" /></Button>
                    <DeleteButton onConfirm={() => del(i.id)} testid="item-delete" />
                  </>}
                </td>
              </tr>
            ))}
            {!rows.length && <EmptyRow colSpan={7} text="Belum ada barang." />}
          </tbody>
        </table>
      </TableWrap>
      {form && <ItemForm key={form.id || "new"} initial={form} onClose={() => setForm(null)} onSaved={() => { setForm(null); reload(); }} />}
    </div>
  );
}
