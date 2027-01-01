import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useApi, useData, errMsg } from "@/lib/api";
import { PageHeader, Panel, Field, NInput, SaveButton, Loading } from "@/components/admin/common";

const FIELDS = [
  ["company_name", "Nama perusahaan", 2], ["short_name", "Singkatan"], ["director", "Nama direktur (tanda tangan invoice)"],
  ["address", "Alamat kantor / dapur", 2], ["phone", "Telepon"], ["whatsapp", "Nomor WhatsApp (format 62812...)"],
  ["email", "Email"], ["npwp", "NPWP"], ["tagline", "Tagline landing page", 2],
];

export default function SettingsPage() {
  const api = useApi();
  const { data } = useData("/settings");
  const [f, setF] = useState(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (data) setF(data); }, [data]);
  if (!f) return <Loading />;
  const setBank = (i, k, v) => setF({ ...f, bank_accounts: f.bank_accounts.map((b, j) => (j === i ? { ...b, [k]: v } : b)) });
  const save = async () => {
    setSaving(true);
    try { await api.put("/settings", { ...f, pph_rate: Number(f.pph_rate), due_days: Number(f.due_days) }); toast.success("Profil perusahaan tersimpan"); }
    catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };
  return (
    <div data-testid="settings-page">
      <PageHeader title="Profil Perusahaan" desc="Dipakai di landing page, kop surat invoice, dan laporan. Ganti semua isian bertanda [ ... ].">
        <SaveButton saving={saving} onClick={save} data-testid="settings-save">Simpan perubahan</SaveButton>
      </PageHeader>
      <Panel className="p-5 grid sm:grid-cols-2 gap-4 mb-4">
        {FIELDS.map(([k, l, span]) => (
          <Field key={k} label={l} className={span === 2 ? "sm:col-span-2" : ""}>
            <NInput value={f[k] || ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} data-testid={`settings-${k}`} />
          </Field>
        ))}
        <Field label="Profil singkat (landing page)" className="sm:col-span-2">
          <textarea rows={4} className="w-full rounded-md border border-slate-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600" value={f.about || ""} onChange={(e) => setF({ ...f, about: e.target.value })} data-testid="settings-about" />
        </Field>
        <Field label="Tarif PPh dipotong pembeli (%)"><NInput type="number" step="0.01" value={f.pph_rate} onChange={(e) => setF({ ...f, pph_rate: e.target.value })} data-testid="settings-pph" /></Field>
        <Field label="Jatuh tempo invoice (hari)"><NInput type="number" value={f.due_days} onChange={(e) => setF({ ...f, due_days: e.target.value })} data-testid="settings-due" /></Field>
      </Panel>
      <Panel className="p-5">
        <div className="font-semibold mb-3">Rekening pembayaran</div>
        <div className="space-y-2">
          {(f.bank_accounts || []).map((b, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2">
              <NInput placeholder="Bank" value={b.bank} onChange={(e) => setBank(i, "bank", e.target.value)} data-testid={`bank-name-${i}`} />
              <NInput placeholder="No. rekening" value={b.number} onChange={(e) => setBank(i, "number", e.target.value)} data-testid={`bank-number-${i}`} />
              <NInput placeholder="Atas nama" value={b.holder} onChange={(e) => setBank(i, "holder", e.target.value)} data-testid={`bank-holder-${i}`} />
              <Button variant="ghost" size="icon" aria-label="Hapus rekening" onClick={() => setF({ ...f, bank_accounts: f.bank_accounts.filter((_, j) => j !== i) })}><X className="h-4 w-4" /></Button>
            </div>
          ))}
        </div>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => setF({ ...f, bank_accounts: [...(f.bank_accounts || []), { bank: "", number: "", holder: f.company_name }] })} data-testid="bank-add"><Plus className="h-4 w-4 mr-1" />Tambah rekening</Button>
      </Panel>
    </div>
  );
}
