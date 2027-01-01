import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useApi, useData, errMsg } from "@/lib/api";
import { tgl } from "@/lib/format";
import { PageHeader, Field, NInput, NSelect, TableWrap, EmptyRow, Loading, SaveButton } from "@/components/admin/common";
import { roleLabel, useMe } from "@/components/admin/AdminLayout";

function AddUserDialog({ roles, onClose, onSaved }) {
  const api = useApi();
  const [f, setF] = useState({ name: "", email: "", password: "", role: "katering" });
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (!f.name || !f.email || !f.password) return toast.error("Nama, email, dan password wajib diisi");
    if (f.password.length < 6) return toast.error("Password minimal 6 karakter");
    setSaving(true);
    try {
      await api.post("/users", f);
      toast.success("Pengguna baru ditambahkan");
      onSaved();
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md" data-testid="add-user-dialog">
        <DialogHeader><DialogTitle>Tambah pengguna baru</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Field label="Nama lengkap"><NInput value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Budi Santoso" data-testid="new-user-name" /></Field>
          <Field label="Email"><NInput type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="budi@catering-demo.local" data-testid="new-user-email" /></Field>
          <Field label="Password (min. 6 karakter)"><NInput type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} placeholder="••••••" data-testid="new-user-password" /></Field>
          <Field label="Role">
            <NSelect value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} data-testid="new-user-role">
              {(roles || []).map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}
            </NSelect>
          </Field>
        </div>
        <DialogFooter><SaveButton saving={saving} onClick={save} data-testid="new-user-save">Simpan</SaveButton></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function UsersPage() {
  const api = useApi();
  const me = useMe();
  const canEdit = me.perms.includes("admin_only");
  const { data, loading, reload } = useData("/users");
  const [adding, setAdding] = useState(false);
  const change = async (uid, role) => {
    try { await api.patch(`/users/${uid}/role`, { role }); toast.success("Role diperbarui"); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  if (loading && !data) return <Loading />;
  return (
    <div data-testid="users-page">
      <PageHeader title="Pengguna & Role" desc="Super Admin dapat menambahkan user baru atau mengubah role user yang sudah terdaftar.">
        {canEdit && (
          <Button className="bg-emerald-700 hover:bg-emerald-800" onClick={() => setAdding(true)} data-testid="user-add-btn">
            <Plus className="h-4 w-4 mr-1" /> Tambah user
          </Button>
        )}
      </PageHeader>
      <TableWrap>
        <table className="tbl" data-testid="users-table">
          <thead><tr><th>Nama</th><th>Email</th><th>Terdaftar</th><th>Role</th></tr></thead>
          <tbody>
            {(data?.users || []).map((u) => (
              <tr key={u.user_id} data-testid="user-row">
                <td>{u.name || "-"}</td><td>{u.email || u.user_id}</td><td className="whitespace-nowrap">{tgl(u.created_at)}</td>
                <td>
                  {canEdit ? (
                    <NSelect className="w-56" value={u.role} disabled={u.user_id === me.user_id} onChange={(e) => change(u.user_id, e.target.value)} data-testid="user-role-select">
                      {data.roles.map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}
                    </NSelect>
                  ) : (
                    <span className="text-sm font-medium text-slate-700">{roleLabel(u.role)}</span>
                  )}
                </td>
              </tr>
            ))}
            {!(data?.users || []).length && <EmptyRow colSpan={4} text="Belum ada pengguna." />}
          </tbody>
        </table>
      </TableWrap>
      <div className="mt-4 text-sm text-slate-600 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <div><b>Super Admin</b>: semua modul, tambah user, edit role user, setting aplikasi.</div>
        <div><b>Admin Logistik</b>: input barang masuk, satuan, harga, barang keluar, stock opname.</div>
        <div><b>Admin Katering</b>: input pengiriman katering, cetak surat jalan, input pengeluaran belanja bahan.</div>
        <div><b>Admin Keuangan</b>: semua akses Logistik &amp; Katering, generate invoice, rekap katering, kas, piutang, laba rugi.</div>
        <div><b>Owner</b>: akses semua modul &amp; dashboard hanya lihat saja (bisa filtering data).</div>
      </div>
      {adding && <AddUserDialog roles={data?.roles || []} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />}
    </div>
  );
}

