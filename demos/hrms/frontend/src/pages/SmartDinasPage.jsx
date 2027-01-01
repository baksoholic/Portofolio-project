import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { todayWIB } from "@/lib/date";
import { useAuth } from "@/context/AuthContext";
import { useConfirm } from "@/context/ConfirmContext";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  MapPin,
  Plus,
  CheckCircle,
  X,
  FilePdf,
  CalendarBlank,
  ShieldWarning,
  ShieldCheck,
  PaperPlaneTilt,
  FileText,
  UploadSimple,
  ArrowsClockwise,
} from "@phosphor-icons/react";
import { toast } from "sonner";

const STATUS_META = {
  menunggu_validasi_ks: { label: "Menunggu Validasi KS", c: "border-amber-500 text-amber-700 bg-amber-50" },
  koreksi: { label: "Perlu Koreksi", c: "border-rose-500 text-rose-700 bg-rose-50" },
  valid: { label: "Valid (Susun Laporan)", c: "border-sky-500 text-sky-700 bg-sky-50" },
  draft_laporan: { label: "Draft Laporan", c: "border-indigo-500 text-indigo-700 bg-indigo-50" },
  menunggu_persetujuan_ks: { label: "Menunggu Persetujuan Laporan KS", c: "border-amber-500 text-amber-700 bg-amber-50" },
  menunggu_verifikasi_keuangan: { label: "Menunggu Verifikasi Keuangan", c: "border-purple-500 text-purple-700 bg-purple-50" },
  selesai: { label: "Selesai & Arsip PDF", c: "border-emerald-600 text-emerald-700 bg-emerald-50" },
};

const RISK_META = {
  low: { label: "GPS Aman", c: "border-emerald-500 text-emerald-700 bg-emerald-50" },
  medium: { label: "Perlu Perhatian", c: "border-amber-500 text-amber-700 bg-amber-50" },
  high: { label: "Indikasi Anomali GPS", c: "border-rose-600 text-rose-700 bg-rose-50" },
};

export default function SmartDinasPage() {
  const { user } = useAuth();
  const { prompt } = useConfirm();
  const isViewer = user?.role === "viewer";
  const isFinance = ["keuangan", "kabid_keuangan"].includes(user?.role);
  const canValidateKs = ["kepala_unit", "kabid_sdm"].includes(user?.role) || user?.employee_scope === "unit";

  const [dashboard, setDashboard] = useState(null);
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [wilayahFilter, setWilayahFilter] = useState("all");
  const [calDate, setCalDate] = useState(() => todayWIB());

  // Form Pengajuan / Koreksi
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    wilayah: "dalam_wilayah",
    tujuan: "",
    uraian_keperluan: "",
    lokasi_label: "",
    lat: null,
    lng: null,
    accuracy: null,
    gps_samples: [],
    bukti_foto_path: "",
    photo_sha256: "",
  });
  const [capturingGps, setCapturingGps] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Laporan draft state
  const [laporanModalTrip, setLaporanModalTrip] = useState(null);
  const [laporanForm, setLaporanForm] = useState({ ringkasan_hasil: "", catatan_tambahan: "" });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [dRes, tRes] = await Promise.all([
        api.get("/smart-dinas/dashboard"),
        api.get("/smart-dinas", { params: { status: statusFilter, wilayah: wilayahFilter } }),
      ]);
      setDashboard(dRes.data);
      setTrips(Array.isArray(tRes.data) ? tRes.data : []);
    } catch (e) {
      toast.error(e.response?.data?.detail || "Gagal memuat data DinasKu");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, wilayahFilter]);

  const captureMultiSampleGps = () => {
    if (!navigator.geolocation) {
      return toast.error("Browser/perangkat tidak mendukung GPS Geolocation");
    }
    setCapturingGps(true);
    const samples = [];
    let watchId = null;
    const finish = () => {
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      setCapturingGps(false);
      if (samples.length === 0) {
        toast.error("Gagal membaca lokasi GPS. Pastikan izin lokasi aktif.");
        return;
      }
      const last = samples[samples.length - 1];
      setForm((f) => ({
        ...f,
        lat: last.lat,
        lng: last.lng,
        accuracy: last.accuracy,
        gps_samples: samples,
      }));
      toast.success(`Lokasi terdeteksi (${samples.length} sampel GPS, akurasi ±${Math.round(last.accuracy || 0)} m)`);
    };

    const timer = setTimeout(finish, 4500);
    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        samples.push({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy ?? null,
          altitude: pos.coords.altitude ?? null,
          speed: pos.coords.speed ?? null,
          heading: pos.coords.heading ?? null,
          timestamp: pos.timestamp || Date.now(),
        });
        if (samples.length >= 3) {
          clearTimeout(timer);
          finish();
        }
      },
      (err) => {
        clearTimeout(timer);
        if (watchId !== null) navigator.geolocation.clearWatch(watchId);
        setCapturingGps(false);
        toast.error(`Gagal mengambil GPS: ${err.message}`);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleUploadBukti = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { data } = await api.post("/smart-dinas/upload-bukti", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setForm((f) => ({ ...f, bukti_foto_path: data.path, photo_sha256: data.sha256 || "" }));
      toast.success("Bukti foto terunggah & terverifikasi SHA-256");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Gagal mengunggah bukti foto");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const submitTrip = async () => {
    if (!form.tujuan.trim() || !form.uraian_keperluan.trim()) {
      return toast.error("Tujuan dan uraian keperluan wajib diisi");
    }
    if (form.lat === null || form.lng === null) {
      return toast.error("Silakan aktifkan & konfirmasi lokasi GPS terlebih dahulu");
    }
    if (!form.bukti_foto_path) {
      return toast.error("Bukti foto kegiatan wajib diunggah");
    }
    setSubmitting(true);
    try {
      if (editingId) {
        await api.put(`/smart-dinas/${editingId}`, form);
        toast.success("Perbaikan pengajuan berhasil dikirim ulang ke Kepala Sekolah");
        setEditingId(null);
      } else {
        await api.post("/smart-dinas", form);
        toast.success("Pengajuan perjalanan dinas terkirim");
      }
      setForm({
        wilayah: "dalam_wilayah",
        tujuan: "",
        uraian_keperluan: "",
        lokasi_label: "",
        lat: null,
        lng: null,
        accuracy: null,
        gps_samples: [],
        bukti_foto_path: "",
        photo_sha256: "",
      });
      loadAll();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Gagal mengirim pengajuan");
    } finally {
      setSubmitting(false);
    }
  };

  const startKoreksiEdit = (trip) => {
    setEditingId(trip.id);
    setForm({
      wilayah: trip.wilayah || "dalam_wilayah",
      tujuan: trip.tujuan || "",
      uraian_keperluan: trip.uraian_keperluan || "",
      lokasi_label: trip.lokasi_label || "",
      lat: trip.lat ?? null,
      lng: trip.lng ?? null,
      accuracy: trip.accuracy ?? null,
      gps_samples: [],
      bukti_foto_path: trip.bukti_foto_path || "",
      photo_sha256: trip.photo_sha256 || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleValidasiKs = async (tripId, decision) => {
    let catatan = "";
    if (decision === "koreksi") {
      const res = await prompt({
        title: "Catatan Koreksi Perjalanan Dinas",
        label: "Catatan koreksi untuk pegawai",
        placeholder: "Tuliskan hal yang perlu diperbaiki pegawai...",
        confirmLabel: "Kirim Koreksi",
        required: true,
      });
      if (res === null) return;
      catatan = res.trim();
    }
    try {
      await api.post(`/smart-dinas/${tripId}/validasi-ks`, { decision, catatan });
      toast.success(decision === "valid" ? "Perjalanan dinas divalidasi (VALID)" : "Dikembalikan ke pegawai untuk koreksi");
      loadAll();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Gagal memvalidasi");
    }
  };

  const saveLaporan = async (submitForApproval) => {
    if (!laporanModalTrip) return;
    if (!laporanForm.ringkasan_hasil.trim()) return toast.error("Ringkasan hasil wajib diisi");
    try {
      await api.post(`/smart-dinas/${laporanModalTrip.id}/laporan`, {
        ringkasan_hasil: laporanForm.ringkasan_hasil,
        catatan_tambahan: laporanForm.catatan_tambahan,
        submit_for_approval: submitForApproval,
      });
      toast.success(submitForApproval ? "Laporan diajukan ke Kepala Sekolah" : "Draft laporan disimpan");
      setLaporanModalTrip(null);
      loadAll();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Gagal menyimpan laporan");
    }
  };

  const handleSetujuiLaporan = async (tripId) => {
    try {
      await api.post(`/smart-dinas/${tripId}/setujui-laporan`);
      toast.success("Laporan disetujui Kepala Sekolah & diteruskan ke Biro Keuangan");
      loadAll();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Gagal menyetujui laporan");
    }
  };

  const handleVerifikasiKeuangan = async (tripId, decision) => {
    let catatan = "";
    if (decision === "koreksi") {
      const res = await prompt({
        title: "Catatan Perbaikan Biro Keuangan",
        label: "Catatan perbaikan (opsional)",
        placeholder: "Tuliskan catatan perbaikan jika ada...",
        confirmLabel: "Kembalikan ke Draft",
      });
      if (res === null) return;
      catatan = res.trim();
    }
    try {
      await api.post(`/smart-dinas/${tripId}/verifikasi-keuangan`, { decision, catatan });
      toast.success(decision === "valid" ? "Diverifikasi Biro Keuangan — PDF Final siap diunduh" : "Dikembalikan ke draft laporan");
      loadAll();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Gagal verifikasi keuangan");
    }
  };

  const openFile = async (path) => {
    try {
      const res = await api.get(`/files/${path}`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      window.open(url, "_blank", "noopener,noreferrer");
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      toast.error("Gagal membuka file");
    }
  };

  const downloadPdf = async (trip) => {
    try {
      const res = await api.get(`/smart-dinas/${trip.id}/pdf`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `DinasKu_${(trip.nomor_surat || trip.id).replace(/\//g, "_")}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      toast.error(e.response?.data?.detail || "Gagal mengunduh PDF Final");
    }
  };

  const tripsOnCalDate = trips.filter((t) => t.tanggal_server === calDate);

  return (
    <div className="p-4 sm:p-8 lg:p-12 max-w-[1400px]">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono tracking-[0.3em] uppercase text-[#047857] mb-2">/ DinasKu — Perjalanan Dinas</p>
          <h1 className="font-display text-4xl sm:text-5xl font-black tracking-tight">DinasKu</h1>
          <p className="text-slate-600 mt-2">Sistem Administrasi Perjalanan Dinas Digital dengan verifikasi GPS Anti-Spoofing &amp; EXIF.</p>
        </div>
        <Button variant="outline" onClick={loadAll} className="rounded-sm h-9 text-xs font-mono">
          <ArrowsClockwise size={14} className="mr-1.5" /> Muat Ulang
        </Button>
      </div>

      {/* Dashboard Overview Cards */}
      {dashboard && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          <Card className="p-4 rounded-sm border-[#E4E4E7] shadow-none bg-white">
            <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Total Perjalanan</p>
            <p className="font-display text-3xl font-black mt-1">{dashboard.total}</p>
            <p className="text-[11px] text-slate-500 mt-1">Dalam: {dashboard.dalam_wilayah} · Luar: {dashboard.luar_wilayah}</p>
          </Card>
          <Card className="p-4 rounded-sm border-[#E4E4E7] shadow-none bg-white">
            <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Menunggu Validasi KS</p>
            <p className="font-display text-3xl font-black text-amber-600 mt-1">{dashboard.menunggu_validasi_ks}</p>
            <p className="text-[11px] text-slate-500 mt-1">Koreksi: {dashboard.koreksi}</p>
          </Card>
          <Card className="p-4 rounded-sm border-[#E4E4E7] shadow-none bg-white">
            <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Verifikasi Keuangan</p>
            <p className="font-display text-3xl font-black text-purple-700 mt-1">{dashboard.menunggu_verifikasi_keuangan}</p>
            <p className="text-[11px] text-slate-500 mt-1">Selesai (PDF): {dashboard.selesai}</p>
          </Card>
          <Card className="p-4 rounded-sm border-[#E4E4E7] shadow-none bg-white">
            <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Anomali GPS Tinggi</p>
            <p className={`font-display text-3xl font-black mt-1 ${dashboard.risiko_gps_tinggi > 0 ? "text-rose-600" : "text-emerald-700"}`}>
              {dashboard.risiko_gps_tinggi}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Deteksi Multi-Sample &amp; EXIF</p>
          </Card>
        </div>
      )}

      <Tabs defaultValue="pengajuan" className="w-full">
        <TabsList className="bg-white rounded-sm border border-[#E4E4E7] p-1 h-auto flex-wrap mb-6">
          <TabsTrigger value="pengajuan" className="rounded-sm text-xs font-mono uppercase data-[state=active]:bg-[#047857] data-[state=active]:text-white">
            Pengajuan &amp; Database
          </TabsTrigger>
          <TabsTrigger value="kalender" className="rounded-sm text-xs font-mono uppercase data-[state=active]:bg-[#047857] data-[state=active]:text-white">
            <CalendarBlank size={13} className="mr-1.5" /> Kalender Harian
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pengajuan" className="space-y-6">
          {/* Form Pengajuan */}
          {!isViewer && (
            <Card className="p-6 rounded-sm border-[#E4E4E7] shadow-none bg-white">
              <div className="flex items-center justify-between mb-4">
                <p className="text-[10px] font-mono tracking-[0.2em] uppercase text-slate-500">
                  {editingId ? "Perbaikan Pengajuan (Koreksi)" : "Form Perjalanan Dinas Baru"}
                </p>
                {editingId && (
                  <Button size="sm" variant="ghost" onClick={() => setEditingId(null)} className="h-7 text-xs">
                    Batal Edit
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
                <div>
                  <Label htmlFor="dinasku-wilayah" className="text-xs mb-1.5 block">Kategori Wilayah</Label>
                  <Select value={form.wilayah} onValueChange={(v) => setForm({ ...form, wilayah: v })}>
                    <SelectTrigger id="dinasku-wilayah" className="rounded-sm h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="dalam_wilayah">Dalam Wilayah (Unit A)</SelectItem>
                      <SelectItem value="luar_wilayah">Luar Wilayah</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="dinasku-tujuan" className="text-xs mb-1.5 block">Tujuan Perjalanan</Label>
                  <Input
                    id="dinasku-tujuan"
                    value={form.tujuan}
                    onChange={(e) => setForm({ ...form, tujuan: e.target.value })}
                    placeholder="Contoh: Dinas Pendidikan Kota Tangerang"
                    className="rounded-sm h-9"
                  />
                </div>
                <div>
                  <Label htmlFor="dinasku-lokasi" className="text-xs mb-1.5 block">Lokasi / Alamat Singkat</Label>
                  <Input
                    id="dinasku-lokasi"
                    value={form.lokasi_label}
                    onChange={(e) => setForm({ ...form, lokasi_label: e.target.value })}
                    placeholder="Contoh: Kec. Unit A, Kota Tangerang"
                    className="rounded-sm h-9"
                  />
                </div>
              </div>

              <div className="mb-3">
                <Label htmlFor="dinasku-uraian" className="text-xs mb-1.5 block">Uraian Keperluan</Label>
                <Textarea
                  id="dinasku-uraian"
                  rows={2}
                  value={form.uraian_keperluan}
                  onChange={(e) => setForm({ ...form, uraian_keperluan: e.target.value })}
                  placeholder="Jelaskan agenda/keperluan perjalanan dinas..."
                  className="rounded-sm"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div className="p-3.5 rounded-sm border border-slate-200 bg-slate-50/70 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold flex items-center gap-1.5">
                      <MapPin size={15} weight="bold" className="text-[#047857]" /> Konfirmasi GPS (Anti-Fake-GPS)
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={captureMultiSampleGps}
                      disabled={capturingGps}
                      className="h-8 text-xs rounded-sm border-[#047857] text-[#047857]"
                    >
                      {capturingGps ? "Mengambil 3 Sampel..." : "Aktifkan & Ambil GPS"}
                    </Button>
                  </div>
                  {form.lat !== null ? (
                    <p className="text-[11px] font-mono text-emerald-800">
                      {form.lat.toFixed(6)}, {form.lng.toFixed(6)} · Akurasi ±{Math.round(form.accuracy || 0)} m ({form.gps_samples.length} sampel)
                    </p>
                  ) : (
                    <p className="text-[11px] text-slate-500">Sistem mengambil beberapa sampel GPS + telemetri untuk mendeteksi Fake GPS.</p>
                  )}
                </div>

                <div className="p-3.5 rounded-sm border border-slate-200 bg-slate-50/70 space-y-2">
                  <Label htmlFor="dinasku-bukti-foto" className="text-xs font-semibold flex items-center gap-1.5">
                    <UploadSimple size={15} weight="bold" className="text-[#047857]" /> Bukti Foto Kegiatan (Wajib Kamera Terbaru)
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="dinasku-bukti-foto"
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp"
                      capture="environment"
                      onChange={handleUploadBukti}
                      disabled={uploadingPhoto}
                      className="h-8 text-xs rounded-sm"
                    />
                    {form.bukti_foto_path && (
                      <button type="button" onClick={() => openFile(form.bukti_foto_path)} className="text-xs font-mono text-[#047857] underline shrink-0">
                        Lihat
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">Dicek hash SHA-256 (anti-reuse) dan metadata EXIF lokasi/waktu foto.</p>
                </div>
              </div>

              <Button
                onClick={submitTrip}
                disabled={submitting || capturingGps || uploadingPhoto}
                className="rounded-sm bg-[#047857] hover:bg-[#065F46] text-white"
              >
                <PaperPlaneTilt size={14} weight="bold" className="mr-1.5" />
                {submitting ? "Mengirim..." : editingId ? "Kirim Perbaikan" : "Kirim Pengajuan"}
              </Button>
            </Card>
          )}

          {/* Tabel Database Perjalanan */}
          <Card className="rounded-sm border-[#E4E4E7] shadow-none bg-white overflow-x-auto">
            <div className="p-4 border-b border-[#E4E4E7] flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-lg font-bold">Database Perjalanan Dinas</h3>
              <div className="flex flex-wrap gap-2">
                <Select value={wilayahFilter} onValueChange={setWilayahFilter}>
                  <SelectTrigger className="h-8 w-44 rounded-sm text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Wilayah</SelectItem>
                    <SelectItem value="dalam_wilayah">Dalam Wilayah</SelectItem>
                    <SelectItem value="luar_wilayah">Luar Wilayah</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="h-8 w-52 rounded-sm text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Status</SelectItem>
                    {Object.entries(STATUS_META).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/80">
                  <TableHead className="font-mono text-[10px] uppercase">Tanggal &amp; Pegawai</TableHead>
                  <TableHead className="font-mono text-[10px] uppercase">Tujuan &amp; Wilayah</TableHead>
                  <TableHead className="font-mono text-[10px] uppercase">Keamanan GPS</TableHead>
                  <TableHead className="font-mono text-[10px] uppercase">Status</TableHead>
                  <TableHead className="text-right font-mono text-[10px] uppercase">Aksi Workflow</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-xs font-mono text-slate-400">Memuat...</TableCell></TableRow>
                ) : trips.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-xs font-mono text-slate-400">Belum ada data perjalanan dinas.</TableCell></TableRow>
                ) : trips.map((t) => {
                  const st = STATUS_META[t.status] || { label: t.status, c: "" };
                  const sec = t.gps_security || { trust_score: 0, risk_level: "medium", anomalies: [] };
                  const rk = RISK_META[sec.risk_level] || RISK_META.medium;
                  const isOwner = t.pegawai_id === user?.employee_id;
                  return (
                    <TableRow key={t.id} className="border-[#E4E4E7]">
                      <TableCell>
                        <p className="font-mono text-xs font-semibold">{t.tanggal_server} · {t.waktu_server}</p>
                        <p className="text-sm font-medium">{t.pegawai_nama}</p>
                        <p className="text-[11px] text-slate-500">{t.unit}</p>
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-sm">{t.tujuan}</p>
                        <p className="text-xs text-slate-600 line-clamp-2">{t.uraian_keperluan}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[10px] font-mono px-1.5 py-0.5 bg-slate-100 rounded-sm">
                            {t.wilayah === "luar_wilayah" ? "Luar Wilayah" : "Dalam Wilayah"}
                          </span>
                          {t.bukti_foto_path && (
                            <button type="button" onClick={() => openFile(t.bukti_foto_path)} className="text-[11px] font-mono text-[#047857] underline flex items-center gap-0.5">
                              <FileText size={12} /> Bukti Foto
                            </button>
                          )}
                        </div>
                        {t.koreksi_note && t.status === "koreksi" && (
                          <p className="text-[11px] text-rose-700 mt-1 font-medium">Catatan Koreksi: {t.koreksi_note}</p>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`rounded-sm text-[10px] font-mono ${rk.c}`}>
                          {sec.risk_level === "low" ? <ShieldCheck size={12} className="mr-1" /> : <ShieldWarning size={12} className="mr-1" />}
                          {sec.trust_score}/100 · {rk.label}
                        </Badge>
                        <p className="text-[10px] font-mono text-slate-500 mt-1">{t.lat}, {t.lng}</p>
                        {sec.anomalies?.length > 0 && (
                          <ul className="text-[10px] text-rose-700 mt-1 list-disc pl-3">
                            {sec.anomalies.map((a, idx) => <li key={idx}>{a.message}</li>)}
                          </ul>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`rounded-sm text-[10px] font-mono ${st.c}`}>{st.label}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex flex-col items-end gap-1.5">
                          {canValidateKs && t.status === "menunggu_validasi_ks" && (
                            <div className="flex gap-1">
                              <Button size="sm" onClick={() => handleValidasiKs(t.id, "valid")} className="h-7 text-[10px] rounded-sm bg-[#16A34A] hover:bg-[#15803d]">
                                <CheckCircle size={12} className="mr-1" /> Valid
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => handleValidasiKs(t.id, "koreksi")} className="h-7 text-[10px] rounded-sm border-rose-500 text-rose-600">
                                <X size={12} className="mr-1" /> Koreksi
                              </Button>
                            </div>
                          )}
                          {isOwner && t.status === "koreksi" && (
                            <Button size="sm" variant="outline" onClick={() => startKoreksiEdit(t)} className="h-7 text-[10px] rounded-sm border-amber-500 text-amber-700">
                              Perbaiki Data
                            </Button>
                          )}
                          {(isOwner || user?.role === "kabid_sdm") && ["valid", "draft_laporan"].includes(t.status) && (
                            <Button
                              size="sm"
                              onClick={() => {
                                setLaporanModalTrip(t);
                                setLaporanForm({
                                  ringkasan_hasil: t.laporan?.ringkasan_hasil || "",
                                  catatan_tambahan: t.laporan?.catatan_tambahan || "",
                                });
                              }}
                              className="h-7 text-[10px] rounded-sm bg-sky-600 hover:bg-sky-700 text-white"
                            >
                              <Plus size={12} className="mr-1" /> Susun Laporan
                            </Button>
                          )}
                          {canValidateKs && t.status === "menunggu_persetujuan_ks" && (
                            <Button size="sm" onClick={() => handleSetujuiLaporan(t.id)} className="h-7 text-[10px] rounded-sm bg-[#047857] hover:bg-[#065F46] text-white">
                              Setujui Laporan (KS)
                            </Button>
                          )}
                          {isFinance && t.status === "menunggu_verifikasi_keuangan" && (
                            <div className="flex gap-1">
                              <Button size="sm" onClick={() => handleVerifikasiKeuangan(t.id, "valid")} className="h-7 text-[10px] rounded-sm bg-purple-700 hover:bg-purple-800 text-white">
                                Verifikasi Keuangan
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => handleVerifikasiKeuangan(t.id, "koreksi")} className="h-7 text-[10px] rounded-sm border-rose-500 text-rose-600">
                                Kembalikan
                              </Button>
                            </div>
                          )}
                          {t.status === "selesai" && (
                            <Button size="sm" variant="outline" onClick={() => downloadPdf(t)} className="h-7 text-[10px] rounded-sm border-[#047857] text-[#047857]">
                              <FilePdf size={13} className="mr-1" /> Unduh PDF Final
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="kalender">
          <Card className="p-6 rounded-sm border-[#E4E4E7] shadow-none bg-white space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold">Kalender Harian Perjalanan Dinas</h3>
                <p className="text-xs text-slate-500">Pilih tanggal untuk melihat daftar pegawai yang melakukan perjalanan dinas.</p>
              </div>
              <Input type="date" value={calDate} onChange={(e) => setCalDate(e.target.value)} className="h-9 w-44 rounded-sm font-mono text-xs" />
            </div>
            {tripsOnCalDate.length === 0 ? (
              <p className="text-xs font-mono text-slate-400 py-6 text-center">Tidak ada perjalanan dinas pada tanggal {calDate}.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {tripsOnCalDate.map((t) => (
                  <div key={t.id} className="p-3.5 rounded-sm border border-slate-200 bg-slate-50/70">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm">{t.pegawai_nama}</span>
                      <Badge variant="outline" className="text-[10px] font-mono rounded-sm">{(STATUS_META[t.status] || {}).label || t.status}</Badge>
                    </div>
                    <p className="text-xs text-slate-700 mt-1">{t.tujuan} — {t.uraian_keperluan}</p>
                    <p className="text-[11px] font-mono text-slate-500 mt-1">{t.waktu_server} · GPS Trust: {(t.gps_security || {}).trust_score ?? 0}/100</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </TabsContent>
      </Tabs>

      {/* Modal Penyusunan Laporan */}
      <Dialog
        open={Boolean(laporanModalTrip)}
        onOpenChange={(open) => {
          if (!open) setLaporanModalTrip(null);
        }}
      >
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg rounded-sm bg-white border-[#E4E4E7] p-6">
          {laporanModalTrip && (
            <div className="space-y-4">
              <DialogHeader>
                <p className="text-[10px] font-mono uppercase tracking-wider text-[#047857]">Draft Laporan Perjalanan Dinas</p>
                <DialogTitle className="font-display text-lg font-bold text-slate-900">
                  {laporanModalTrip.tujuan}
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500">
                  {laporanModalTrip.pegawai_nama} · {laporanModalTrip.tanggal_server}
                </DialogDescription>
              </DialogHeader>
              <div>
                <Label htmlFor="laporan-ringkasan-hasil" className="text-xs mb-1.5 block">Ringkasan Hasil Kegiatan</Label>
                <Textarea
                  id="laporan-ringkasan-hasil"
                  rows={4}
                  value={laporanForm.ringkasan_hasil}
                  onChange={(e) => setLaporanForm({ ...laporanForm, ringkasan_hasil: e.target.value })}
                  placeholder="Tuliskan hasil perjalanan dinas..."
                  className="rounded-sm"
                />
              </div>
              <div>
                <Label htmlFor="laporan-catatan-tambahan" className="text-xs mb-1.5 block">Catatan Tambahan (Opsional)</Label>
                <Input
                  id="laporan-catatan-tambahan"
                  value={laporanForm.catatan_tambahan}
                  onChange={(e) => setLaporanForm({ ...laporanForm, catatan_tambahan: e.target.value })}
                  className="rounded-sm h-9"
                />
              </div>
              <DialogFooter className="gap-2 pt-2">
                <Button variant="ghost" onClick={() => setLaporanModalTrip(null)} className="rounded-sm text-xs">Batal</Button>
                <Button variant="outline" onClick={() => saveLaporan(false)} className="rounded-sm text-xs">Simpan Draft</Button>
                <Button onClick={() => saveLaporan(true)} className="rounded-sm bg-[#047857] hover:bg-[#065F46] text-white text-xs">
                  Ajukan ke Kepala Sekolah
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
