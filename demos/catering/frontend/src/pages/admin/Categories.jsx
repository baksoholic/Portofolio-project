import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useApi, useData, errMsg } from "@/lib/api";
import { PageHeader, Panel, NInput, DeleteButton } from "@/components/admin/common";
import { useMe } from "@/components/admin/AdminLayout";

function Column({ type, cats, canEdit, reload }) {
  const api = useApi();
  const [name, setName] = useState("");
  const slug = type === "Belanja Bahan" ? "bahan" : "operasional";
  const add = async () => {
    if (!name.trim()) return;
    try { await api.post("/categories", { type, name: name.trim() }); setName(""); toast.success("Sub-kategori ditambahkan"); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const del = async (id) => { try { await api.delete(`/categories/${id}`); reload(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <Panel className="p-5" data-testid={`cat-col-${slug}`}>
      <h2 className="font-semibold text-slate-900">{type}</h2>
      <ul className="mt-3 divide-y divide-slate-100">
        {cats.map((c) => (
          <li key={c.id} className="flex items-center justify-between py-2 text-sm" data-testid="cat-item">
            {c.name}
            {canEdit && <DeleteButton onConfirm={() => del(c.id)} testid="cat-delete" desc="Data pengeluaran lama tetap menyimpan nama sub-kategori ini." />}
          </li>
        ))}
      </ul>
      {canEdit && (
        <div className="flex gap-2 mt-3">
          <NInput placeholder="Sub-kategori baru" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} data-testid={`cat-input-${slug}`} />
          <Button className="bg-emerald-700 hover:bg-emerald-800" onClick={add} data-testid={`cat-add-${slug}`}><Plus className="h-4 w-4" /></Button>
        </div>
      )}
    </Panel>
  );
}

export default function Categories() {
  const me = useMe();
  const { data, reload } = useData("/categories");
  const canEdit = me.perms.includes("customers");
  return (
    <div data-testid="categories-page">
      <PageHeader title="Kategori Biaya" desc="Master sub-kategori untuk Belanja Bahan (HPP) dan Operasional." />
      <div className="grid md:grid-cols-2 gap-4">
        {["Belanja Bahan", "Operasional"].map((t) => <Column key={t} type={t} cats={(data || []).filter((c) => c.type === t)} canEdit={canEdit} reload={reload} />)}
      </div>
    </div>
  );
}
