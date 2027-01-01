import { useState } from "react";
import { Plus, Pencil, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useApi, useData, errMsg } from "@/lib/api";
import { rp } from "@/lib/format";
import { PageHeader, Panel, Field, NInput, DeleteButton, SaveButton, Loading, StatusPill } from "@/components/admin/common";
import { useMe } from "@/components/admin/AdminLayout";

const empty = () => ({ name: "", address: "", pic: "", phone: "", location: "", active: true, packages: [{ name: "Makan Siang Reguler", price: 15000 }] });

function CustomerForm({ initial, onClose, onSaved }) {
  const api = useApi();
  const [f, setF] = useState(initial);
  const [saving, setSaving] = useState(false);
  const setPkg = (i, k, v) => setF({ ...f, packages: f.packages.map((p, j) => (j === i ? { ...p, [k]: v } : p)) });
  const save = async () => {
    if (!f.name) return toast.error("Nama customer wajib diisi");
    setSaving(true);
    try {
      const body = { ...f, packages: f.packages.filter((p) => p.name).map((p) => ({ name: p.name, price: Number(p.price || 0) })) };
      if (f.id) await api.put(`/customers/${f.id}`, body); else await api.post("/customers", body);
      toast.success("Customer tersimpan");
      onSaved();
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-xl max-h-[92vh] overflow-y-auto" data-testid="customer-dialog">
        <DialogHeader><DialogTitle>{f.id ? "Ubah customer" : "Tambah customer"}</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nama customer" className="col-span-2"><NInput value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} data-testid="customer-name" /></Field>
          <Field label="Alamat" className="col-span-2"><NInput value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} data-testid="customer-address" /></Field>
          <Field label="PIC"><NInput value={f.pic} onChange={(e) => setF({ ...f, pic: e.target.value })} data-testid="customer-pic" /></Field>
          <Field label="Telepon PIC"><NInput value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} data-testid="customer-phone" /></Field>
          <Field label="Lokasi / keterangan default"><NInput value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} data-testid="customer-location" /></Field>
          <label className="flex items-center gap-2 text-sm mt-5">
            <input type="checkbox" className="h-4 w-4 accent-emerald-700" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} data-testid="customer-active" /> Customer aktif
          </label>
        </div>
        <div className="mt-2">
          <div className="text-sm font-semibold mb-2">Daftar harga / paket katering</div>
          <div className="space-y-2">
            {f.packages.map((p, i) => (
              <div key={i} className="flex gap-2">
                <NInput placeholder="Nama paket" value={p.name} onChange={(e) => setPkg(i, "name", e.target.value)} data-testid={`package-name-${i}`} />
                <NInput type="number" className="w-36" placeholder="Harga" value={p.price} onChange={(e) => setPkg(i, "price", e.target.value)} data-testid={`package-price-${i}`} />
                <Button variant="ghost" size="icon" aria-label="Hapus paket" onClick={() => setF({ ...f, packages: f.packages.filter((_, j) => j !== i) })}><X className="h-4 w-4" /></Button>
              </div>
            ))}
          </div>
          <Button variant="outline" size="sm" className="mt-2" onClick={() => setF({ ...f, packages: [...f.packages, { name: "", price: "" }] })} data-testid="package-add"><Plus className="h-4 w-4 mr-1" />Tambah paket</Button>
        </div>
        <DialogFooter><SaveButton saving={saving} onClick={save} data-testid="customer-save">Simpan</SaveButton></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function Customers() {
  const api = useApi();
  const me = useMe();
  const canEdit = me.perms.includes("customers");
  const { data, loading, reload } = useData("/customers");
  const [form, setForm] = useState(null);
  const del = async (id) => { try { await api.delete(`/customers/${id}`); toast.success("Customer dihapus"); reload(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <div data-testid="customers-page">
      <PageHeader title="Master Customer" desc="Data customer, PIC, dan daftar harga paket katering.">
        {canEdit && <Button className="bg-emerald-700 hover:bg-emerald-800" onClick={() => setForm(empty())} data-testid="customer-add-btn"><Plus className="h-4 w-4 mr-1" />Tambah customer</Button>}
      </PageHeader>
      {loading && !data ? <Loading /> : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {(data || []).map((c) => (
            <Panel key={c.id} className="p-5 flex flex-col" data-testid="customer-card">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-slate-900">{c.name}</h3>
                  <p className="text-sm text-slate-500 mt-0.5">{c.address || "-"}</p>
                </div>
                <StatusPill status={c.active ? "Tervalidasi" : "x"} label={c.active ? "Aktif" : "Nonaktif"} />
              </div>
              <div className="text-sm text-slate-600 mt-3">PIC: {c.pic || "-"} · {c.phone || "-"}</div>
              <ul className="mt-3 divide-y divide-slate-100 border-t border-slate-100 text-sm flex-1">
                {c.packages.map((p) => <li key={p.name} className="flex justify-between py-2"><span>{p.name}</span><span className="tnum font-medium">{rp(p.price)}</span></li>)}
              </ul>
              {canEdit && (
                <div className="flex justify-end gap-1 mt-3">
                  <Button variant="outline" size="sm" onClick={() => setForm(c)} data-testid="customer-edit"><Pencil className="h-4 w-4 mr-1" />Ubah</Button>
                  <DeleteButton onConfirm={() => del(c.id)} testid="customer-delete" />
                </div>
              )}
            </Panel>
          ))}
        </div>
      )}
      {form && <CustomerForm key={form.id || "new"} initial={form} onClose={() => setForm(null)} onSaved={() => { setForm(null); reload(); }} />}
    </div>
  );
}
