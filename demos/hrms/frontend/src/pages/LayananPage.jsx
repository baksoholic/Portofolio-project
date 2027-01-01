import { useCallback, useEffect, useState } from "react";
import { api, fileUrl } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useConfirm } from "@/context/ConfirmContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  ClipboardText,
  UploadSimple,
  Trash,
  CheckCircle,
  X,
  PaperPlaneTilt,
  FileText,
  Clock,
} from "@phosphor-icons/react";
import { toast } from "sonner";

const DEFAULT_TYPES = [
  {
    key: "mutasi_bpjs",
    label: "Permohonan Mutasi BPJS",
    require_attachment: true,
    attachment_hint: "Wajib unggah Kartu Keluarga (KK) atau bukti pendukung relevan (Akte/KTP).",
  },
  {
    key: "update_keluarga",
    label: "Permohonan Update Data Keluarga",
    require_attachment: true,
    attachment_hint: "Wajib unggah Kartu Keluarga (KK) atau bukti pendukung relevan (Akte/KTP).",
  },
  {
    key: "surat_keterangan_bekerja",
    label: "Permohonan Surat Keterangan Bekerja",
    require_attachment: false,
    attachment_hint: "Lampiran bersifat opsional.",
  },
  {
    key: "pengesahan_slip_gaji",
    label: "Permohonan Pengesahan Slip Gaji",
    require_attachment: false,
    attachment_hint: "Lampiran bersifat opsional (mis. slip gaji / keperluan pengesahan).",
  },
];

const STATUS_META = {
  pending_kabid: { label: "Menunggu Kabid SDM", c: "border-[#D97706] text-[#D97706] bg-amber-50" },
  approved_kabid: { label: "Disetujui Kabid SDM (Proses Admin)", c: "border-[#0EA5E9] text-[#0EA5E9] bg-sky-50" },
  completed: { label: "Selesai Diproses", c: "border-[#16A34A] text-[#16A34A] bg-green-50" },
  rejected: { label: "Ditolak", c: "border-[#DC2626] text-[#DC2626] bg-red-50" },
};

export default function LayananPage() {
  const { user } = useAuth();
  const { confirm } = useConfirm();
  const isKabid = user?.role === "kabid_sdm";
  const isAdmin = user?.role === "admin";
  const isViewer = user?.role === "viewer";
  const canRequest = !isViewer;

  const [types, setTypes] = useState(DEFAULT_TYPES);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [jenisFilter, setJenisFilter] = useState("all");

  // Form state
  const [jenis, setJenis] = useState("mutasi_bpjs");
  const [keterangan, setKeterangan] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Decision modal state (Kabid SDM / Admin SDM)
  const [decisionModal, setDecisionModal] = useState(null); // { item, mode: "kabid" | "admin", approved: boolean }
  const [komentar, setKomentar] = useState("");
  const [deciding, setDeciding] = useState(false);

  const selectedMeta = types.find((t) => t.key === jenis) || DEFAULT_TYPES[0];

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter !== "all") params.status = statusFilter;
      if (jenisFilter !== "all") params.jenis = jenisFilter;
      const [tRes, lRes] = await Promise.all([
        api.get("/layanan/types").catch(() => ({ data: DEFAULT_TYPES })),
        api.get("/layanan", { params }),
      ]);
      if (Array.isArray(tRes.data) && tRes.data.length > 0) setTypes(tRes.data);
      setItems(lRes.data || []);
    } catch {
      toast.error("Gagal memuat data layanan kepegawaian");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, jenisFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    try {
      const uploaded = [];
      for (const f of files) {
        const fd = new FormData();
        fd.append("file", f);
        const { data } = await api.post("/layanan/upload", fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        uploaded.push(data);
      }
      setAttachments((prev) => [...prev, ...uploaded]);
      toast.success(`${uploaded.length} lampiran berhasil diunggah`);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Gagal mengunggah lampiran");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const submitForm = async (e) => {
    e.preventDefault();
    if (selectedMeta.require_attachment && attachments.length === 0) {
      return toast.error(`${selectedMeta.label} wajib mengunggah Kartu Keluarga atau bukti pendukung (Akte/KTP).`);
    }
    if (keterangan.trim().length < 5) {
      return toast.error("Keterangan permohonan wajib diisi minimal 5 karakter");
    }
    setSubmitting(true);
    try {
      await api.post("/layanan", {
        jenis,
        keterangan: keterangan.trim(),
        attachments,
      });
      toast.success("Permohonan layanan kepegawaian dikirim ke Kabid SDM");
      setKeterangan("");
      setAttachments([]);
      await load();
      window.dispatchEvent(new Event("layanan-changed"));
    } catch (err) {
      toast.error(err.response?.data?.detail || "Gagal mengirim permohonan");
    } finally {
      setSubmitting(false);
    }
  };

  const openDecision = (item, mode, approved) => {
    setDecisionModal({ item, mode, approved });
    setKomentar("");
  };

  const submitDecision = async (e) => {
    e.preventDefault();
    if (!decisionModal) return;
    const { item, mode, approved } = decisionModal;
    if (!approved && !komentar.trim()) {
      return toast.error("Kolom komentar wajib diisi saat menolak permohonan");
    }
    setDeciding(true);
    try {
      const endpoint = mode === "kabid" ? `/layanan/${item.id}/decide-kabid` : `/layanan/${item.id}/process-admin`;
      await api.post(endpoint, { approved, komentar: komentar.trim() });
      toast.success(
        approved
          ? mode === "kabid"
            ? "Permohonan disetujui & diteruskan ke notifikasi Admin SDM"
            : "Permohonan layanan ditandai selesai"
          : "Permohonan layanan ditolak"
      );
      setDecisionModal(null);
      setKomentar("");
      await load();
      window.dispatchEvent(new Event("layanan-changed"));
    } catch (err) {
      toast.error(err.response?.data?.detail || "Gagal memproses permohonan");
    } finally {
      setDeciding(false);
    }
  };

  const cancelItem = async (id) => {
    const ok = await confirm({
      title: "Batalkan Permohonan",
      description: "Batalkan permohonan layanan ini?",
      confirmLabel: "Ya, Batalkan",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await api.delete(`/layanan/${id}`);
      toast.success("Permohonan dibatalkan");
      await load();
      window.dispatchEvent(new Event("layanan-changed"));
    } catch (err) {
      toast.error(err.response?.data?.detail || "Gagal membatalkan permohonan");
    }
  };

  return (
    <div className="p-4 sm:p-8 lg:p-12 max-w-[1400px]">
      <div className="mb-8">
        <p className="text-xs font-mono tracking-[0.3em] uppercase text-[#047857] mb-2">/ Layanan Kepegawaian</p>
        <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight flex items-center gap-3">
          <ClipboardText size={32} weight="duotone" className="text-[#047857]" />
          Layanan Kepegawaian
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Pengajuan Mutasi BPJS, Update Data Keluarga, Surat Keterangan Bekerja, dan Pengesahan Slip Gaji.
        </p>
      </div>

      {/* SLA Banner */}
      <div className="rounded-sm border border-emerald-200 bg-emerald-50/70 px-4 py-3 mb-6 flex items-center gap-2.5 text-xs sm:text-sm text-emerald-950">
        <Clock size={18} weight="bold" className="text-[#047857] shrink-0" />
        <span>
          <strong>Estimasi Layanan:</strong> Setiap permohonan akan ditinjau Kabid SDM &amp; diproses oleh Admin SDM{" "}
          <strong>maksimal dalam 2 hari kerja</strong>.
        </span>
      </div>

      {/* Form Pengajuan */}
      {canRequest && (
        <Card className="rounded-sm border border-[#E4E4E7] shadow-none bg-white p-6 mb-6" data-testid="layanan-form-card">
          <p className="text-[10px] font-mono tracking-[0.2em] uppercase text-slate-500 mb-4">
            Ajukan Permohonan Layanan Baru
          </p>
          <form onSubmit={submitForm} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="layanan-jenis" className="text-xs mb-1.5 block">Jenis Permohonan *</Label>
                <Select value={jenis} onValueChange={setJenis}>
                  <SelectTrigger id="layanan-jenis" data-testid="layanan-jenis-select" className="rounded-sm h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {types.map((t) => (
                      <SelectItem key={t.key} value={t.key}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="layanan-file-input" className="text-xs mb-1.5 block">
                  Upload Dokumen Pendukung {selectedMeta.require_attachment ? "*" : "(Opsional)"}
                </Label>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-2 px-3 h-10 rounded-sm border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer">
                    <UploadSimple size={15} weight="bold" className="text-[#047857]" />
                    {uploading ? "Mengunggah..." : "Pilih File (KK / Akte / KTP / PDF)"}
                    <input
                      id="layanan-file-input"
                      type="file"
                      multiple
                      accept=".jpg,.jpeg,.png,.webp,.pdf"
                      onChange={handleFileUpload}
                      disabled={uploading}
                      className="hidden"
                      data-testid="layanan-file-input"
                    />
                  </label>
                </div>
                <p className={`text-[11px] mt-1 ${selectedMeta.require_attachment ? "text-amber-700 font-medium" : "text-slate-500"}`}>
                  {selectedMeta.attachment_hint}
                </p>
              </div>
            </div>

            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {attachments.map((att, idx) => (
                  <div
                    key={att.path || idx}
                    className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-sm border border-emerald-200 bg-emerald-50/60 text-xs text-slate-800"
                  >
                    <FileText size={14} weight="bold" className="text-[#047857]" />
                    <a href={fileUrl(att.path)} target="_blank" rel="noopener noreferrer" className="hover:underline font-mono">
                      {att.name}
                    </a>
                    <button
                      type="button"
                      onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-slate-400 hover:text-[#DC2626]"
                      title="Hapus lampiran"
                    >
                      <X size={13} weight="bold" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div>
              <Label htmlFor="layanan-keterangan" className="text-xs mb-1.5 block">Keterangan / Detail Permohonan *</Label>
              <Textarea
                id="layanan-keterangan"
                rows={3}
                data-testid="layanan-keterangan-input"
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                placeholder="Jelaskan rincian permohonan Anda (mis. penambahan anggota keluarga baru / keperluan surat keterangan bekerja / bulan slip gaji yang perlu disahkan)..."
                className="rounded-sm"
              />
            </div>

            <Button
              type="submit"
              disabled={submitting || uploading}
              data-testid="layanan-submit-btn"
              className="rounded-sm bg-[#047857] hover:bg-[#065F46] text-white"
            >
              <PaperPlaneTilt size={15} weight="bold" className="mr-2" />
              {submitting ? "Mengirim..." : "Kirim Permohonan"}
            </Button>
          </form>
        </Card>
      )}

      {/* Filter & List */}
      <Card className="rounded-sm border border-[#E4E4E7] shadow-none bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h3 className="font-display text-lg font-bold">Daftar &amp; Riwayat Permohonan Layanan</h3>
            <p className="text-xs text-slate-500">
              Alur: Pengajuan Pegawai → Persetujuan Kabid SDM → Tindak Lanjut Admin SDM (maks. 2 hari kerja).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={jenisFilter} onValueChange={setJenisFilter}>
              <SelectTrigger className="w-52 rounded-sm h-9 text-xs">
                <SelectValue placeholder="Semua Jenis" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Jenis Layanan</SelectItem>
                {types.map((t) => (
                  <SelectItem key={t.key} value={t.key}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-48 rounded-sm h-9 text-xs">
                <SelectValue placeholder="Semua Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Status</SelectItem>
                <SelectItem value="pending_kabid">Menunggu Kabid SDM</SelectItem>
                <SelectItem value="approved_kabid">Disetujui Kabid (Proses Admin)</SelectItem>
                <SelectItem value="completed">Selesai Diproses</SelectItem>
                <SelectItem value="rejected">Ditolak</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {loading ? (
          <p className="text-xs font-mono text-slate-400 py-8 text-center">Memuat permohonan...</p>
        ) : items.length === 0 ? (
          <p className="text-xs font-mono text-slate-400 py-8 text-center">Belum ada permohonan layanan kepegawaian.</p>
        ) : (
          <div className="space-y-3">
            {items.map((it) => {
              const st = STATUS_META[it.status] || { label: it.status, c: "border-slate-300 text-slate-600" };
              const canCancel =
                it.status === "pending_kabid" &&
                (isAdmin || isKabid || it.created_by === user?.user_id || (user?.employee_id && it.pegawai_id === user.employee_id));
              return (
                <div
                  key={it.id}
                  data-testid={`layanan-item-${it.id}`}
                  className="p-4 rounded-sm border border-slate-200 hover:border-emerald-300 transition-colors space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className={`rounded-sm text-[10px] font-mono uppercase ${st.c}`}>
                          {st.label}
                        </Badge>
                        <span className="font-display font-bold text-base text-slate-900">{it.jenis_label}</span>
                        {it.estimasi_selesai && (
                          <span className="text-[11px] font-mono text-slate-500">
                            · Maks. 2 hari kerja (s/d {it.estimasi_selesai})
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-mono text-slate-500">
                        Pemohon: <strong className="text-slate-700">{it.pegawai_nama || "-"}</strong>
                        {it.pegawai_nip ? ` (${it.pegawai_nip})` : ""}
                        {it.pegawai_unit ? ` · ${it.pegawai_unit}` : ""}
                        {it.created_at ? ` · Diajukan ${new Date(it.created_at).toLocaleString("id-ID")}` : ""}
                      </p>
                      <p className="text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-sm p-2.5">
                        {it.keterangan}
                      </p>

                      {(it.attachments || []).length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <span className="text-[11px] font-mono text-slate-500">Lampiran:</span>
                          {it.attachments.map((att, idx) => (
                            <a
                              key={att.path || idx}
                              href={fileUrl(att.path)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-sm text-xs bg-sky-50 text-sky-700 hover:bg-sky-100 border border-sky-200"
                            >
                              <FileText size={13} weight="bold" />
                              {att.name || `Dokumen ${idx + 1}`}
                            </a>
                          ))}
                        </div>
                      )}

                      {it.komentar_kabid && (
                        <div className="text-xs bg-emerald-50 border border-emerald-200 text-emerald-950 rounded-sm p-2.5">
                          <strong>Komentar Kabid SDM ({it.kabid_decided_by_name || "Kabid SDM"}):</strong> {it.komentar_kabid}
                        </div>
                      )}
                      {it.komentar_admin && (
                        <div className="text-xs bg-sky-50 border border-sky-200 text-sky-950 rounded-sm p-2.5">
                          <strong>Komentar Admin SDM ({it.admin_decided_by_name || "Admin SDM"}):</strong> {it.komentar_admin}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {isKabid && it.status === "pending_kabid" && (
                        <>
                          <Button
                            size="sm"
                            data-testid={`layanan-kabid-approve-${it.id}`}
                            onClick={() => openDecision(it, "kabid", true)}
                            className="rounded-sm bg-[#16A34A] hover:bg-[#15803d] h-8 text-xs text-white"
                          >
                            <CheckCircle size={13} weight="bold" className="mr-1" /> Setujui
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            data-testid={`layanan-kabid-reject-${it.id}`}
                            onClick={() => openDecision(it, "kabid", false)}
                            className="rounded-sm border-[#DC2626] text-[#DC2626] h-8 text-xs"
                          >
                            <X size={13} weight="bold" className="mr-1" /> Tolak
                          </Button>
                        </>
                      )}

                      {(isAdmin || isKabid) && it.status === "approved_kabid" && (
                        <>
                          <Button
                            size="sm"
                            data-testid={`layanan-admin-complete-${it.id}`}
                            onClick={() => openDecision(it, "admin", true)}
                            className="rounded-sm bg-[#047857] hover:bg-[#065F46] h-8 text-xs text-white"
                          >
                            <CheckCircle size={13} weight="bold" className="mr-1" /> Selesaikan
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            data-testid={`layanan-admin-reject-${it.id}`}
                            onClick={() => openDecision(it, "admin", false)}
                            className="rounded-sm border-[#DC2626] text-[#DC2626] h-8 text-xs"
                          >
                            <X size={13} weight="bold" className="mr-1" /> Tolak
                          </Button>
                        </>
                      )}

                      {canCancel && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => cancelItem(it.id)}
                          className="h-8 text-xs text-slate-500 hover:text-[#DC2626]"
                        >
                          <Trash size={13} weight="bold" className="mr-1" /> Batalkan
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Dialog Komentar Persetujuan / Penolakan */}
      <Dialog open={!!decisionModal} onOpenChange={(o) => !o && setDecisionModal(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">
              {decisionModal?.approved
                ? decisionModal?.mode === "kabid"
                  ? "Setujui Permohonan Layanan"
                  : "Selesaikan Permohonan Layanan"
                : "Tolak Permohonan Layanan"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={submitDecision} className="space-y-3 py-1">
            {decisionModal?.item && (
              <div className="text-xs bg-slate-50 border border-slate-200 rounded-sm p-3 space-y-1">
                <p className="font-semibold text-slate-800">
                  {decisionModal.item.pegawai_nama} — {decisionModal.item.jenis_label}
                </p>
                <p className="text-slate-600">{decisionModal.item.keterangan}</p>
              </div>
            )}
            <div>
              <Label htmlFor="layanan-decision-komentar" className="text-xs block mb-1">
                Komentar {decisionModal?.approved ? "(Opsional)" : "* (Wajib saat menolak)"}
              </Label>
              <Textarea
                id="layanan-decision-komentar"
                rows={3}
                data-testid="layanan-decision-komentar"
                value={komentar}
                onChange={(e) => setKomentar(e.target.value)}
                placeholder={
                  decisionModal?.approved
                    ? "Tambahkan catatan / instruksi tindak lanjut untuk Admin SDM atau pemohon..."
                    : "Jelaskan alasan penolakan atau dokumen yang perlu dilengkapi..."
                }
                className="rounded-sm"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDecisionModal(null)} className="rounded-sm">
                Batal
              </Button>
              <Button
                type="submit"
                disabled={deciding}
                data-testid="layanan-decision-submit"
                className={`rounded-sm text-white ${
                  decisionModal?.approved ? "bg-[#047857] hover:bg-[#065F46]" : "bg-[#DC2626] hover:bg-[#b91c1c]"
                }`}
              >
                {deciding ? "Menyimpan..." : decisionModal?.approved ? "Simpan & Lanjutkan" : "Tolak Permohonan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
