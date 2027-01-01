import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useConfirm } from "@/context/ConfirmContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Megaphone, Trash, PaperPlaneTilt, EnvelopeSimple, FloppyDisk, Clock, PencilSimple } from "@phosphor-icons/react";
import { toast } from "sonner";

const toLocalDatetimeInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const formatWibDateTime = (iso) => {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const STATUS_BADGE = {
  draft: { label: "Draft", c: "border-slate-300 text-slate-700 bg-slate-100" },
  scheduled: { label: "Terjadwal", c: "border-amber-400 text-amber-800 bg-amber-50" },
  published: { label: "Published", c: "border-emerald-400 text-emerald-800 bg-emerald-50" },
};

const EMPTY_FORM = {
  title: "",
  message: "",
  level: "info",
  status: "published",
  publish_at: "",
  send_email: false,
};

export default function AnnouncementsPage() {
  const { user } = useAuth();
  const { confirm } = useConfirm();
  const isAdmin = ["admin", "kabid_sdm"].includes(user?.role);
  const [items, setItems] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = async () => setItems((await api.get("/announcements")).data);
  useEffect(() => { load(); }, []);

  const submit = async () => {
    if (!form.title || !form.message) return toast.error("Judul & pesan wajib diisi");
    if (form.status === "scheduled" && !form.publish_at) {
      return toast.error("Tanggal dan jam publish wajib diisi untuk pengumuman terjadwal");
    }
    try {
      const payload = {
        ...form,
        publish_at: form.status === "scheduled" ? form.publish_at : "",
      };
      const { data } = editingId
        ? await api.put(`/announcements/${editingId}`, payload)
        : await api.post("/announcements", payload);

      if (form.status === "draft") {
        toast.success("Pengumuman disimpan sebagai Draft");
      } else if (form.status === "scheduled") {
        toast.success(`Pengumuman dijadwalkan untuk ${formatWibDateTime(data?.publish_at)}`);
      } else if (form.send_email && data?.email_queued) {
        toast.success(`Pengumuman dipublish + antrian email ke ${data.email_recipients_count} penerima`);
      } else if (form.send_email && !data?.email_queued) {
        toast.warning("Pengumuman disimpan, tetapi email tidak terkirim (SMTP belum diatur di Data Master -> Institusi).");
      } else {
        toast.success(editingId ? "Pengumuman diperbarui" : "Pengumuman dipublish");
      }
      setEditingId(null);
      setForm(EMPTY_FORM);
      load();
    } catch (e) { toast.error(e.response?.data?.detail || "Gagal"); }
  };

  const startEdit = (a) => {
    const eff = a.effective_status || a.status || "published";
    setEditingId(a.id);
    setForm({
      title: a.title || "",
      message: a.message || "",
      level: a.level || "info",
      status: eff === "scheduled" ? "scheduled" : eff === "draft" ? "draft" : "published",
      publish_at: toLocalDatetimeInput(a.publish_at),
      send_email: Boolean(a.send_email),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const publishNow = async (a) => {
    try {
      await api.put(`/announcements/${a.id}`, { status: "published", publish_at: "" });
      toast.success("Pengumuman dipublish sekarang");
      load();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Gagal mempublish");
    }
  };

  const resendEmail = async (id) => {
    try {
      const { data } = await api.post(`/announcements/${id}/send-email`);
      toast.success(`Email pengumuman dijadwalkan ke ${data.queued} penerima`);
      load();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Gagal mengirim email");
    }
  };

  const del = async (id) => {
    const ok = await confirm({
      title: "Hapus Pengumuman",
      description: "Hapus pengumuman ini?",
      confirmLabel: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    await api.delete(`/announcements/${id}`);
    toast.success("Dihapus");
    if (editingId === id) {
      setEditingId(null);
      setForm(EMPTY_FORM);
    }
    load();
  };

  return (
    <div className="p-8 lg:p-12 max-w-[1200px]">
      <div className="mb-8">
        <p className="text-xs font-mono tracking-[0.3em] uppercase text-[#047857] mb-2">/ 008 — Komunikasi</p>
        <h1 className="font-display text-4xl sm:text-5xl font-black tracking-tight">Pengumuman</h1>
      </div>
      {isAdmin && (
        <Card className="rounded-sm border border-[#E4E4E7] shadow-none bg-white p-6 mb-8">
          <div className="flex items-center justify-between mb-4">
            <p className="text-[10px] font-mono tracking-[0.2em] uppercase text-slate-500">
              {editingId ? "Edit Pengumuman" : "Buat Pengumuman Baru"}
            </p>
            {editingId && (
              <Button size="sm" variant="ghost" onClick={() => { setEditingId(null); setForm(EMPTY_FORM); }} className="h-7 text-xs">
                Batal Edit
              </Button>
            )}
          </div>
          <div className="space-y-3">
            <div><Label htmlFor="ann-title" className="text-xs mb-1.5 block">Judul</Label><Input id="ann-title" data-testid="ann-title" value={form.title} onChange={e => setForm({...form, title: e.target.value})} className="rounded-sm" /></div>
            <div><Label htmlFor="ann-message" className="text-xs mb-1.5 block">Isi Pesan</Label><Textarea id="ann-message" data-testid="ann-message" rows={4} value={form.message} onChange={e => setForm({...form, message: e.target.value})} className="rounded-sm" /></div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <Label htmlFor="ann-level" className="text-xs mb-1.5 block">Level</Label>
                <Select value={form.level} onValueChange={v => setForm({...form, level: v})}>
                  <SelectTrigger id="ann-level" className="rounded-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="info">Informasi (biru)</SelectItem>
                    <SelectItem value="warning">Peringatan (oranye)</SelectItem>
                    <SelectItem value="success">Sukses (hijau)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="ann-status" className="text-xs mb-1.5 block">Status Publikasi</Label>
                <Select value={form.status} onValueChange={v => setForm({...form, status: v})}>
                  <SelectTrigger id="ann-status" data-testid="ann-status-select" className="rounded-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="published">Publish Sekarang</SelectItem>
                    <SelectItem value="draft">Simpan sebagai Draft</SelectItem>
                    <SelectItem value="scheduled">Jadwalkan Publish</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {form.status === "scheduled" && (
                <div>
                  <Label htmlFor="ann-publish-at" className="text-xs mb-1.5 block">Tanggal &amp; Jam Publish (WIB)</Label>
                  <Input
                    id="ann-publish-at"
                    type="datetime-local"
                    data-testid="ann-publish-at"
                    value={form.publish_at}
                    onChange={e => setForm({...form, publish_at: e.target.value})}
                    className="rounded-sm font-mono text-xs"
                  />
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 pt-1">
              <Checkbox data-testid="ann-email" id="send_email" checked={form.send_email} onCheckedChange={v => setForm({...form, send_email: !!v})} />
              <Label htmlFor="send_email" className="text-sm cursor-pointer">Kirim juga via email ke semua pegawai (saat publish)</Label>
            </div>
            <Button data-testid="ann-submit" onClick={submit} className="rounded-sm bg-[#047857] hover:bg-[#065F46]">
              {form.status === "draft" ? (
                <><FloppyDisk size={14} weight="bold" className="mr-2" /> Simpan Draft</>
              ) : form.status === "scheduled" ? (
                <><Clock size={14} weight="bold" className="mr-2" /> Jadwalkan Pengumuman</>
              ) : (
                <><PaperPlaneTilt size={14} weight="bold" className="mr-2" /> {editingId ? "Simpan & Publish" : "Publish"}</>
              )}
            </Button>
          </div>
        </Card>
      )}
      <Card className="rounded-sm border border-[#E4E4E7] shadow-none bg-white">
        <div className="p-4 border-b border-[#E4E4E7]"><h3 className="font-display text-lg font-bold flex items-center gap-2"><Megaphone size={18} weight="bold" /> Daftar Pengumuman</h3></div>
        <div className="divide-y divide-slate-100">
          {items.length === 0 && <p className="p-8 text-center text-slate-400 font-mono text-xs">Belum ada pengumuman.</p>}
          {items.map(a => {
            const eff = a.effective_status || a.status || "published";
            const stMeta = STATUS_BADGE[eff] || STATUS_BADGE.published;
            return (
              <div key={a.id} className="p-4 flex items-start justify-between gap-3" data-testid={`ann-item-${a.id}`}>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display font-bold text-lg">{a.title}</p>
                    {isAdmin && (
                      <Badge variant="outline" className={`rounded-sm text-[10px] font-mono uppercase ${stMeta.c}`}>
                        {stMeta.label}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-slate-600 whitespace-pre-wrap mt-1">{a.message}</p>
                  <div className="flex flex-wrap items-center gap-3 mt-2 text-xs font-mono text-slate-500">
                    <span>{a.author_name}</span>
                    <span>{new Date(a.created_at).toLocaleDateString("id-ID")}</span>
                    <span className="uppercase">{a.level}</span>
                    {eff === "scheduled" && a.publish_at && (
                      <span className="text-amber-700 font-semibold">Jadwal: {formatWibDateTime(a.publish_at)}</span>
                    )}
                    {a.email_queued ? (
                      <span className="text-[#16A34A]">✓ email ({a.email_recipients_count || "terkirim"})</span>
                    ) : a.send_email ? (
                      <span className="text-amber-600">email belum terkirim (cek SMTP)</span>
                    ) : null}
                  </div>
                </div>
                {isAdmin && (
                  <div className="flex items-center gap-1 shrink-0">
                    {eff !== "published" && (
                      <Button variant="outline" size="sm" onClick={() => publishNow(a)} className="h-7 text-[11px] rounded-sm border-[#047857] text-[#047857] mr-1">
                        Publish Sekarang
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" onClick={() => startEdit(a)} title="Edit Pengumuman" className="h-8 w-8 text-slate-500 hover:text-[#047857]">
                      <PencilSimple size={15} weight="bold" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => resendEmail(a.id)} title="Kirim / Kirim Ulang Email ke Pegawai" className="h-8 w-8 text-slate-500 hover:text-[#047857]">
                      <EnvelopeSimple size={15} weight="bold" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => del(a.id)} className="h-8 w-8 text-slate-400 hover:text-[#DC2626]">
                      <Trash size={14} weight="bold" />
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
