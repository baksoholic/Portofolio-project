import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { offsetDateWIB, formatDateIndo } from "@/lib/date";
import { useAuth } from "@/context/AuthContext";
import { useConfirm } from "@/context/ConfirmContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, CheckCircle, X, ClockClockwise, DownloadSimple, Trash, FloppyDisk, CalendarBlank, UploadSimple, FileText, WarningCircle } from "@phosphor-icons/react";
import { toast } from "sonner";

const JENIS = ["Cuti Tahunan", "Cuti Sakit", "Izin Sakit", "Izin Keperluan Pribadi", "Izin Lainnya"];
const SAKIT_JENIS = ["Cuti Sakit", "Izin Sakit"];

const getOffsetDateStr = offsetDateWIB;
const formatIndoDate = formatDateIndo;
const STATUS = {
  pending_atasan: { label: "Menunggu Atasan", c: "border-[#D97706] text-[#D97706] bg-amber-50" },
  pending_kabid: { label: "Menunggu Kabid SDM", c: "border-[#0EA5E9] text-[#0EA5E9] bg-sky-50" },
  approved: { label: "Disetujui", c: "border-[#16A34A] text-[#16A34A] bg-green-50" },
  rejected: { label: "Ditolak", c: "border-[#DC2626] text-[#DC2626] bg-red-50" },
};

export default function CutiPage() {
  const { user } = useAuth();
  const { confirm, prompt } = useConfirm();
  const isPegawai = user?.role === "pegawai";
  const isViewer = user?.role === "viewer";
  const isAdminSdm = user?.role === "admin";
  const isKabidSdm = user?.role === "kabid_sdm";
  const canManageCuti = isAdminSdm || isKabidSdm;
  const canApproveKabid = isKabidSdm;
  const canExportKehadiran = ["admin", "kabid_sdm", "viewer"].includes(user?.role);
  const [items, setItems] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [pendingAtasan, setPendingAtasan] = useState([]);
  const [missingSuratDokter, setMissingSuratDokter] = useState([]);
  const [kuotaInfo, setKuotaInfo] = useState(null);
  const [dayDetail, setDayDetail] = useState(null);
  const [policyCfg, setPolicyCfg] = useState({ policy: "jabatan_tertentu", jabatan_cuti_tahunan: [], jabatans: [], configured: false });
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [uploadingLampiran, setUploadingLampiran] = useState(false);
  const [uploadingSdId, setUploadingSdId] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchText, setSearchText] = useState("");
  const sdFileRef = useRef(null);
  const sdTargetIdRef = useRef(null);
  const [form, setForm] = useState({
    pegawai_id: user?.employee_id || "",
    jenis: "Cuti Tahunan",
    tanggal_mulai: "",
    tanggal_selesai: "",
    jumlah_hari: 1,
    alasan: "",
    lampiran_path: "",
    lampiran_name: "",
  });
  const todayStr = getOffsetDateStr(0);
  const minCutiDate = getOffsetDateStr(3);
  const isSakitJenis = SAKIT_JENIS.includes(form.jenis);
  const isMendadakForm = Boolean(form.tanggal_mulai && form.tanggal_mulai < minCutiDate);
  const needsSuratCutiWajib = isMendadakForm && !isSakitJenis;

  const load = async () => {
    const reqs = [
      api.get("/cuti"),
      user?.employee_id ? api.get("/cuti/pending-atasan").catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      user?.employee_id ? api.get(`/employees/${user.employee_id}/kuota-cuti`).catch(() => ({ data: null })) : Promise.resolve({ data: null }),
      canManageCuti ? api.get("/cuti/policy").catch(() => ({ data: null })) : Promise.resolve({ data: null }),
      api.get("/cuti/missing-surat-dokter").catch(() => ({ data: [] })),
      canManageCuti ? api.get("/employees", { params: { status_aktif: "aktif" } }).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
    ];
    const [c, p, kq, pol, msd, emps] = await Promise.all(reqs);
    setItems(c.data);
    setPendingAtasan(p.data);
    setMissingSuratDokter(Array.isArray(msd.data) ? msd.data : []);
    if (Array.isArray(emps.data)) setEmployees(emps.data);
    if (kq.data) {
      setKuotaInfo(kq.data);
      if (kq.data.berhak_cuti_tahunan === false) {
        setForm(f => f.jenis === "Cuti Tahunan" ? { ...f, jenis: "Izin Keperluan Pribadi" } : f);
      }
    }
    if (pol.data) setPolicyCfg(pol.data);
    window.dispatchEvent(new Event("cuti-changed"));
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const setTanggal = (k, v) => {
    setForm(f => {
      const n = { ...f, [k]: v };
      if (k === "tanggal_mulai" && n.tanggal_selesai && v && n.tanggal_selesai < v) {
        n.tanggal_selesai = v;
      }
      if (n.tanggal_mulai && n.tanggal_selesai) {
        const d = Math.round((new Date(n.tanggal_selesai) - new Date(n.tanggal_mulai)) / 86400000) + 1;
        n.jumlah_hari = d > 0 ? d : 0;
        if (n.tanggal_selesai >= n.tanggal_mulai) {
          api.get("/cuti/count-days", { params: { tanggal_mulai: n.tanggal_mulai, tanggal_selesai: n.tanggal_selesai } })
            .then(({ data }) => {
              setDayDetail(data);
              setForm(prev => ({ ...prev, jumlah_hari: data.jumlah_hari }));
            })
            .catch(() => setDayDetail(null));
        } else {
          setDayDetail(null);
        }
      } else {
        setDayDetail(null);
      }
      return n;
    });
  };

  const togglePolicyJabatan = (jab) => {
    setPolicyCfg(prev => {
      const exists = prev.jabatan_cuti_tahunan.includes(jab);
      return {
        ...prev,
        jabatan_cuti_tahunan: exists
          ? prev.jabatan_cuti_tahunan.filter(j => j !== jab)
          : [...prev.jabatan_cuti_tahunan, jab],
      };
    });
  };

  const savePolicy = async () => {
    setSavingPolicy(true);
    try {
      const { data } = await api.put("/cuti/policy", {
        policy: policyCfg.policy,
        jabatan_cuti_tahunan: policyCfg.jabatan_cuti_tahunan,
      });
      setPolicyCfg(data);
      toast.success("Kebijakan hak Cuti Tahunan per jabatan tersimpan");
    } catch (e) {
      toast.error(e.response?.data?.detail || "Gagal menyimpan aturan cuti");
    } finally {
      setSavingPolicy(false);
    }
  };

  const allowedJenis = kuotaInfo?.berhak_cuti_tahunan === false
    ? JENIS.filter(j => j !== "Cuti Tahunan")
    : JENIS;

  const handleUploadLampiran = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingLampiran(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { data } = await api.post("/cuti/upload-lampiran", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setForm(f => ({ ...f, lampiran_path: data.lampiran_path, lampiran_name: data.filename || file.name }));
      toast.success("Lampiran berhasil diunggah");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Gagal mengunggah lampiran");
    } finally {
      setUploadingLampiran(false);
    }
  };

  const triggerUploadSuratDokter = (cutiId) => {
    sdTargetIdRef.current = cutiId;
    sdFileRef.current?.click();
  };

  const handleUploadSuratDokter = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    const cutiId = sdTargetIdRef.current;
    if (!file || !cutiId) return;
    setUploadingSdId(cutiId);
    try {
      const fd = new FormData();
      fd.append("file", file);
      await api.post(`/cuti/${cutiId}/surat-dokter`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success("Surat Dokter berhasil diunggah");
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Gagal mengunggah Surat Dokter");
    } finally {
      setUploadingSdId(null);
      sdTargetIdRef.current = null;
    }
  };

  const openLampiran = async (path) => {
    if (!path) return;
    try {
      const res = await api.get(`/files/${path}`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      window.open(url, "_blank", "noopener,noreferrer");
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      toast.error("Gagal membuka lampiran");
    }
  };

  const submit = async () => {
    if (!form.tanggal_mulai || !form.tanggal_selesai) return toast.error("Tanggal wajib diisi");
    if (canManageCuti && !form.pegawai_id) return toast.error("Pilih pegawai terlebih dahulu");
    if (!canManageCuti) {
      if (isSakitJenis && form.tanggal_mulai < todayStr) {
        return toast.error("Izin/Cuti Sakit dapat diajukan mulai hari H atau setelahnya melalui Admin SDM.");
      }
      if (!isSakitJenis && form.tanggal_mulai < minCutiDate) {
        return toast.error(`Pengajuan Cuti & Izin hanya untuk paling lambat 3 hari ke depan (mulai ${formatIndoDate(minCutiDate)}). Pengajuan kurang dari 3 hari diproses melalui Admin SDM dengan melampirkan surat cuti.`);
      }
    }
    if (needsSuratCutiWajib && !form.lampiran_path) {
      return toast.error("Pengajuan Izin/Cuti kurang dari 3 hari melalui Admin SDM wajib melampirkan surat cuti.");
    }
    if (form.tanggal_selesai < form.tanggal_mulai) {
      return toast.error("Tanggal selesai tidak boleh sebelum tanggal mulai");
    }
    try {
      await api.post("/cuti", {
        pegawai_id: canManageCuti ? form.pegawai_id : undefined,
        jenis: form.jenis,
        tanggal_mulai: form.tanggal_mulai,
        tanggal_selesai: form.tanggal_selesai,
        alasan: form.alasan,
        lampiran_path: form.lampiran_path,
      });
      toast.success("Pengajuan cuti terkirim");
      setForm({
        pegawai_id: user?.employee_id || "",
        jenis: "Cuti Tahunan",
        tanggal_mulai: "",
        tanggal_selesai: "",
        jumlah_hari: 1,
        alasan: "",
        lampiran_path: "",
        lampiran_name: "",
      });
      setDayDetail(null);
      load();
    } catch (e) { toast.error(e.response?.data?.detail || "Gagal"); }
  };

  const approveAtasan = async (id, approved) => {
    let note = "";
    if (!approved) {
      const res = await prompt({
        title: "Tolak Pengajuan Cuti / Izin",
        label: "Alasan penolakan",
        placeholder: "Tuliskan alasan penolakan...",
        confirmLabel: "Tolak Pengajuan",
      });
      if (res === null) return;
      note = res.trim();
    }
    try {
      await api.post(`/cuti/${id}/approve-atasan`, { approved, note });
      toast.success(approved ? "Disetujui, diteruskan ke Kabid SDM" : "Ditolak");
      load();
    } catch (e) { toast.error(e.response?.data?.detail || "Gagal"); }
  };
  const approveKabid = async (id, approved) => {
    let note = "";
    if (!approved) {
      const res = await prompt({
        title: "Tolak Pengajuan Cuti / Izin",
        label: "Alasan penolakan",
        placeholder: "Tuliskan alasan penolakan...",
        confirmLabel: "Tolak Pengajuan",
      });
      if (res === null) return;
      note = res.trim();
    }
    try {
      await api.post(`/cuti/${id}/approve-kabid`, { approved, note });
      toast.success(approved ? "Cuti disetujui" : "Ditolak");
      load();
    } catch (e) { toast.error(e.response?.data?.detail || "Gagal"); }
  };

  const removeCuti = async (c) => {
    const own = c.pegawai_id === user?.employee_id && c.status.startsWith("pending");
    const isCancel = own && !canApproveKabid;
    const ok = await confirm({
      title: isCancel ? "Batalkan Pengajuan" : "Hapus Pengajuan",
      description: isCancel ? "Batalkan pengajuan ini?" : "Hapus pengajuan ini secara permanen?",
      confirmLabel: isCancel ? "Ya, Batalkan" : "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await api.delete(`/cuti/${c.id}`);
      toast.success("Pengajuan dihapus");
      load();
    } catch (e) { toast.error(e.response?.data?.detail || "Gagal"); }
  };

  const [tahun, setTahun] = useState(String(new Date().getFullYear()));
  const exportKehadiran = async () => {
    try {
      const res = await api.get("/reports/kehadiran/export", { params: { tahun }, responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url; a.download = `rekap_kehadiran_${tahun}.xlsx`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { toast.error("Gagal mengunduh rekap"); }
  };

  return (
    <div className="p-4 sm:p-8 lg:p-12 max-w-[1400px]">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono tracking-[0.3em] uppercase text-[#047857] mb-2">/ 009 — Cuti & Izin</p>
          <h1 className="font-display text-4xl sm:text-5xl font-black tracking-tight">Cuti & Izin</h1>
        </div>
        {canExportKehadiran && (
          <div className="flex items-center gap-2">
            <Input data-testid="kehadiran-tahun" type="number" value={tahun} onChange={e => setTahun(e.target.value)} className="rounded-sm h-9 w-24 font-mono" />
            <Button data-testid="export-kehadiran-btn" onClick={exportKehadiran} variant="outline" className="rounded-sm h-9 border-[#16A34A] text-[#16A34A] hover:bg-green-50">
              <DownloadSimple size={14} weight="bold" className="mr-2" /> Rekap Kehadiran (Excel)
            </Button>
          </div>
        )}
      </div>

      {canManageCuti ? (
        <div className="rounded-sm border border-emerald-200 bg-emerald-50/70 px-4 py-3 mb-6 text-xs text-emerald-950">
          <strong>Mode Admin SDM &amp; Kabid SDM:</strong> Pengajuan mandiri di sisi pegawai sementara dinonaktifkan. Admin SDM dapat menginput pengajuan cuti/izin pegawai (termasuk pengajuan &lt; 3 hari dengan lampiran surat cuti) serta memantau proses &amp; rekap cuti; persetujuan akhir tetap di Kabid SDM.
        </div>
      ) : (
        <Card className="rounded-sm border border-amber-300 shadow-none bg-amber-50 p-6 mb-6">
          <p className="text-xs font-mono tracking-[0.2em] uppercase text-amber-800 mb-1">Pemeliharaan Sistem</p>
          <h3 className="font-display text-lg font-bold text-amber-950">Fitur Cuti &amp; Izin Dinonaktifkan Sementara</h3>
          <p className="text-sm text-amber-900 mt-1">
            Pengajuan, persetujuan, dan pembatalan Cuti &amp; Izin sementara dinonaktifkan hingga proses migrasi saldo cuti selesai. Riwayat pengajuan dan ekspor rekap kehadiran tetap dapat diakses.
          </p>
        </Card>
      )}

      <input
        ref={sdFileRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,.webp"
        onChange={handleUploadSuratDokter}
        className="hidden"
      />

      {missingSuratDokter.length > 0 && (
        <Card
          className={`rounded-sm border shadow-none p-4 mb-6 ${
            canManageCuti ? "border-rose-300 bg-rose-50" : "border-amber-300 bg-amber-50"
          }`}
          data-testid="missing-surat-dokter-alert"
        >
          <div className="flex items-start gap-2.5 mb-3">
            <WarningCircle size={18} weight="bold" className={canManageCuti ? "text-rose-700 mt-0.5 shrink-0" : "text-amber-700 mt-0.5 shrink-0"} />
            <div>
              <p className={`text-xs font-mono tracking-[0.15em] uppercase font-bold ${canManageCuti ? "text-rose-800" : "text-amber-900"}`}>
                {canManageCuti
                  ? `Notifikasi Admin SDM — ${missingSuratDokter.length} Pegawai Belum Upload Surat Dokter`
                  : `Reminder — Anda Memiliki ${missingSuratDokter.length} Izin/Cuti Sakit Belum Melampirkan Surat Dokter`}
              </p>
              <p className={`text-xs mt-0.5 ${canManageCuti ? "text-rose-900" : "text-amber-900"}`}>
                Batas waktu upload Surat Dokter maksimal <strong>3 hari setelah sakit</strong>.
              </p>
            </div>
          </div>
          <div className="space-y-2">
            {missingSuratDokter.map((m) => (
              <div key={m.id} className="bg-white border border-slate-200 rounded-sm p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs">
                  <p className="font-semibold text-slate-900">
                    {m.pegawai?.nama ? `${m.pegawai.nama}${m.pegawai?.unit ? ` (${m.pegawai.unit})` : ""} · ` : ""}
                    {m.jenis} ({formatIndoDate(m.tanggal_mulai)} s/d {formatIndoDate(m.tanggal_selesai)})
                  </p>
                  <p className="text-slate-600 font-mono text-[11px] mt-0.5">
                    Batas upload: <strong>{formatIndoDate(m.surat_dokter_deadline)}</strong>
                    {typeof m.days_remaining === "number" && (
                      m.overdue ? (
                        <span className="ml-2 text-rose-700 font-bold">(Terlambat {Math.abs(m.days_remaining)} hari)</span>
                      ) : (
                        <span className="ml-2 text-amber-700">(Sisa {m.days_remaining} hari)</span>
                      )
                    )}
                  </p>
                </div>
                {(canManageCuti || m.pegawai_id === user?.employee_id) && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={uploadingSdId === m.id}
                    onClick={() => triggerUploadSuratDokter(m.id)}
                    className="rounded-sm h-8 text-xs border-[#047857] text-[#047857] hover:bg-emerald-50"
                    data-testid={`upload-sd-alert-${m.id}`}
                  >
                    <UploadSimple size={13} weight="bold" className="mr-1.5" />
                    {uploadingSdId === m.id ? "Mengunggah..." : "Upload Surat Dokter"}
                  </Button>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {canManageCuti && (
        <Card className="rounded-sm border border-[#E4E4E7] shadow-none bg-white p-6 mb-6">
          <p className="text-[10px] font-mono tracking-[0.2em] uppercase text-slate-500 mb-4">Ajukan / Input Cuti &amp; Izin</p>
          <div className="mb-4 p-3.5 rounded-sm border border-sky-200 bg-sky-50/70 text-xs text-sky-950 leading-relaxed space-y-1" data-testid="cuti-h3-notice">
            <p className="font-semibold">Ketentuan Pengajuan Cuti &amp; Izin:</p>
            <ul className="list-disc pl-4 space-y-0.5">
              <li>Pengajuan Cuti dan Izin reguler hanya berlaku paling lambat <strong>3 hari ke depan</strong> (mulai <strong>{formatIndoDate(minCutiDate)}</strong>).</li>
              <li>Pengajuan Cuti dan Izin <strong>kurang dari 3 hari (Mendadak)</strong> diproses melalui <strong>Admin SDM</strong> dengan <strong>wajib melampirkan surat cuti</strong>.</li>
              <li><strong>Izin / Cuti Sakit dengan Surat Dokter</strong> dapat diajukan di <strong>hari H</strong>, dengan batas waktu upload Surat Dokter maksimal <strong>3 hari setelah sakit</strong>.</li>
              <li>Alur Persetujuan tetap: <strong>Pegawai → Atasan Langsung → Kabid SDM</strong> (Admin SDM memantau proses &amp; rekap pegawai cuti).</li>
            </ul>
          </div>
          {kuotaInfo && kuotaInfo.berhak_cuti_tahunan === false && (
            <div className="mb-4 p-3.5 rounded-sm border border-amber-200 bg-amber-50/70 text-xs text-amber-950 space-y-1.5">
              <p className="font-semibold flex items-center gap-1.5">
                <CalendarBlank size={15} weight="bold" className="text-amber-700" />
                Hak Libur Pendidik: Libur Semester &amp; Kenaikan Kelas
              </p>
              <p>{kuotaInfo.alasan_cuti}. Pengajuan Cuti Sakit dan Izin tetap dapat dilakukan di bawah.</p>
              {kuotaInfo.libur_semester?.length > 0 && (
                <div className="pt-1 flex flex-wrap gap-2">
                  {kuotaInfo.libur_semester.slice(0, 4).map(ev => (
                    <span key={ev.id} className="px-2 py-0.5 bg-white border border-amber-200 rounded-sm font-mono text-[11px]">
                      {ev.title}: {ev.start_date}{ev.end_date && ev.end_date !== ev.start_date ? ` s/d ${ev.end_date}` : ""}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
          <div className={`grid grid-cols-1 ${canManageCuti ? "md:grid-cols-5" : "md:grid-cols-4"} gap-3 mb-3`}>
            {canManageCuti && (
              <div>
                <Label htmlFor="cuti-pegawai" className="text-xs mb-1.5 block">Pegawai</Label>
                <Select value={form.pegawai_id} onValueChange={v => setForm({ ...form, pegawai_id: v })}>
                  <SelectTrigger id="cuti-pegawai" data-testid="cuti-pegawai" className="rounded-sm h-9"><SelectValue placeholder="Pilih pegawai..." /></SelectTrigger>
                  <SelectContent>
                    {employees.map(emp => (
                      <SelectItem key={emp.id} value={emp.id}>{emp.nama}{emp.unit ? ` (${emp.unit})` : ""}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div>
              <Label htmlFor="cuti-jenis" className="text-xs mb-1.5 block">Jenis</Label>
              <Select value={form.jenis} onValueChange={v => setForm({...form, jenis: v})}>
                <SelectTrigger id="cuti-jenis" data-testid="cuti-jenis" className="rounded-sm h-9"><SelectValue /></SelectTrigger>
                <SelectContent>{allowedJenis.map(j => <SelectItem key={j} value={j}>{j}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label htmlFor="cuti-mulai" className="text-xs mb-1.5 block">Tanggal Mulai</Label><Input id="cuti-mulai" data-testid="cuti-mulai" type="date" min={canManageCuti ? undefined : (isSakitJenis ? todayStr : minCutiDate)} value={form.tanggal_mulai} onChange={e => setTanggal("tanggal_mulai", e.target.value)} className="rounded-sm h-9" /></div>
            <div><Label htmlFor="cuti-selesai" className="text-xs mb-1.5 block">Tanggal Selesai</Label><Input id="cuti-selesai" data-testid="cuti-selesai" type="date" min={form.tanggal_mulai || (canManageCuti ? undefined : (isSakitJenis ? todayStr : minCutiDate))} value={form.tanggal_selesai} onChange={e => setTanggal("tanggal_selesai", e.target.value)} className="rounded-sm h-9" /></div>
            <div><Label htmlFor="cuti-jumlah-hari" className="text-xs mb-1.5 block">Jumlah Hari Kerja</Label><Input id="cuti-jumlah-hari" data-testid="cuti-jumlah-hari" type="number" readOnly value={form.jumlah_hari} className="rounded-sm h-9 font-mono bg-slate-50" /></div>
          </div>
          {dayDetail && (dayDetail.excluded_sundays > 0 || dayDetail.excluded_holidays?.length > 0) && (
            <p className="text-[11px] font-mono text-[#047857] mb-3">
              Dihitung {dayDetail.jumlah_hari} hari kerja (otomatis mengecualikan {dayDetail.excluded_sundays} hari Minggu
              {dayDetail.excluded_holidays?.length > 0 ? ` + ${dayDetail.excluded_holidays.length} hari libur kalender: ${dayDetail.excluded_holidays.map(h => h.title).join(", ")}` : ""}).
            </p>
          )}
          <div className="mb-3">
            <Label htmlFor="cuti-lampiran-input" className="text-xs mb-1.5 block">
              {isSakitJenis
                ? "Lampiran Surat Dokter (Opsional saat pengajuan, maksimal 3 hari setelah sakit)"
                : needsSuratCutiWajib
                  ? "Lampiran Surat Cuti (Wajib untuk pengajuan < 3 hari)"
                  : "Lampiran Surat Cuti / Dokumen Pendukung (Opsional)"}
              {needsSuratCutiWajib && <span className="text-rose-600 ml-1">*</span>}
            </Label>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                id="cuti-lampiran-input"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={handleUploadLampiran}
                disabled={uploadingLampiran}
                data-testid="cuti-lampiran-input"
                className="rounded-sm h-9 max-w-sm text-xs"
              />
              {uploadingLampiran && <span className="text-xs font-mono text-slate-500">Mengunggah...</span>}
              {form.lampiran_path && (
                <div className="flex items-center gap-2 text-xs text-[#047857] font-mono">
                  <button type="button" onClick={() => openLampiran(form.lampiran_path)} className="underline flex items-center gap-1">
                    <FileText size={14} weight="bold" /> {form.lampiran_name || "Lihat Lampiran"}
                  </button>
                  <button type="button" onClick={() => setForm(f => ({ ...f, lampiran_path: "", lampiran_name: "" }))} className="text-rose-600 hover:underline">
                    Hapus
                  </button>
                </div>
              )}
            </div>
          </div>
          <div className="mb-3"><Label htmlFor="cuti-alasan" className="text-xs mb-1.5 block">Alasan</Label><Textarea id="cuti-alasan" rows={2} data-testid="cuti-alasan" value={form.alasan} onChange={e => setForm({...form, alasan: e.target.value})} className="rounded-sm" /></div>
          <Button data-testid="cuti-submit" onClick={submit} disabled={uploadingLampiran} className="rounded-sm bg-[#047857] hover:bg-[#065F46]"><Plus size={14} weight="bold" className="mr-2" /> Ajukan</Button>
        </Card>
      )}

      {canApproveKabid && (
        <Card className="rounded-sm border border-[#E4E4E7] shadow-none bg-white p-6 mb-6">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
            <div>
              <p className="text-[10px] font-mono tracking-[0.2em] uppercase text-slate-500 mb-1">Kebijakan Cuti Tahunan</p>
              <h3 className="font-display text-lg font-bold">Pengaturan Jabatan Penerima Hak Cuti Tahunan</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Guru/pendidik yang tidak dicentang mengikuti <strong>Libur Semester &amp; Kenaikan Kelas</strong> pada Kalender Akademik dan tidak memiliki jatah Cuti Tahunan.
              </p>
            </div>
            <Select value={policyCfg.policy} onValueChange={v => setPolicyCfg(p => ({ ...p, policy: v }))}>
              <SelectTrigger className="w-56 rounded-sm h-9 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="jabatan_tertentu">Hanya Jabatan Tertentu</SelectItem>
                <SelectItem value="semua">Semua Jabatan Berhak</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {policyCfg.policy === "jabatan_tertentu" && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 mb-4">
              {(policyCfg.jabatans || []).map(jab => {
                const checked = policyCfg.jabatan_cuti_tahunan.includes(jab);
                return (
                  <label key={jab} className={`flex items-center gap-2 p-2.5 rounded-sm border text-xs cursor-pointer transition-colors ${checked ? "border-[#047857] bg-emerald-50/50 text-emerald-950 font-medium" : "border-slate-200 text-slate-600"}`}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePolicyJabatan(jab)}
                      className="h-4 w-4 rounded-sm border-slate-300 text-[#047857]"
                    />
                    <span className="truncate" title={jab}>{jab}</span>
                  </label>
                );
              })}
            </div>
          )}
          <Button size="sm" onClick={savePolicy} disabled={savingPolicy} className="rounded-sm bg-[#047857] hover:bg-[#065F46] text-white" data-testid="save-cuti-policy-btn">
            <FloppyDisk size={14} weight="bold" className="mr-1.5" />
            {savingPolicy ? "Menyimpan..." : "Simpan Aturan Cuti Tahunan"}
          </Button>
        </Card>
      )}

      {pendingAtasan.length > 0 && (
        <Card className="rounded-sm border border-[#D97706] shadow-none bg-amber-50 p-4 mb-6">
          <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#78350F] mb-3" data-testid="pending-atasan-title">Tahap 1 — Pengajuan Anak Buah Menunggu Persetujuan Anda ({pendingAtasan.length})</p>
          {pendingAtasan.map(c => (
            <div key={c.id} className="bg-white border border-amber-200 rounded-sm p-3 mb-2 flex items-center justify-between">
              <div><p className="font-medium text-sm">{c.pegawai?.nama ? `${c.pegawai.nama} · ` : ""}{c.jenis} — {c.jumlah_hari} hari</p><p className="text-xs text-slate-500">{c.tanggal_mulai} s/d {c.tanggal_selesai}: {c.alasan}</p></div>
              <div className="flex gap-2">
                <Button size="sm" data-testid={`atasan-approve-${c.id}`} onClick={() => approveAtasan(c.id, true)} className="rounded-sm bg-[#16A34A] hover:bg-[#15803d] h-8 text-xs"><CheckCircle size={12} weight="bold" className="mr-1" /> Setujui</Button>
                <Button size="sm" variant="outline" data-testid={`atasan-reject-${c.id}`} onClick={() => approveAtasan(c.id, false)} className="rounded-sm border-[#DC2626] text-[#DC2626] h-8 text-xs"><X size={12} weight="bold" className="mr-1" /> Tolak</Button>
              </div>
            </div>
          ))}
        </Card>
      )}

      <Card className="rounded-sm border border-[#E4E4E7] shadow-none bg-white overflow-x-auto">
        <div className="p-4 border-b border-[#E4E4E7] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold flex items-center gap-2"><ClockClockwise size={18} weight="bold" /> Riwayat &amp; Proses Pengajuan Cuti</h3>
            {canManageCuti && (
              <div className="flex flex-wrap gap-2 mt-2 text-[11px] font-mono">
                <span className="px-2 py-0.5 rounded-sm bg-slate-100 text-slate-700">Total: {items.length}</span>
                <span className="px-2 py-0.5 rounded-sm bg-amber-50 text-amber-800 border border-amber-200">Menunggu Atasan: {items.filter(x => x.status === "pending_atasan").length}</span>
                <span className="px-2 py-0.5 rounded-sm bg-sky-50 text-sky-800 border border-sky-200">Menunggu Kabid SDM: {items.filter(x => x.status === "pending_kabid").length}</span>
                <span className="px-2 py-0.5 rounded-sm bg-emerald-50 text-emerald-800 border border-emerald-200">Disetujui: {items.filter(x => x.status === "approved").length}</span>
                <span className="px-2 py-0.5 rounded-sm bg-rose-50 text-rose-800 border border-rose-200">Ditolak: {items.filter(x => x.status === "rejected").length}</span>
              </div>
            )}
          </div>
          {(canManageCuti || isViewer) && (
            <div className="flex flex-wrap items-center gap-2">
              <Input
                placeholder="Cari nama pegawai..."
                value={searchText}
                onChange={e => setSearchText(e.target.value)}
                className="rounded-sm h-8 w-44 text-xs"
              />
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="rounded-sm h-8 w-44 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Status</SelectItem>
                  <SelectItem value="pending_atasan">Menunggu Atasan</SelectItem>
                  <SelectItem value="pending_kabid">Menunggu Kabid SDM</SelectItem>
                  <SelectItem value="approved">Disetujui</SelectItem>
                  <SelectItem value="rejected">Ditolak</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
        <Table>
          <TableHeader>
            <TableRow className="border-[#E4E4E7] bg-slate-50/80 hover:bg-slate-50/80">
              {!isPegawai && <TableHead className="font-mono text-[10px] tracking-[0.2em] uppercase text-slate-500">Pegawai</TableHead>}
              <TableHead className="font-mono text-[10px] tracking-[0.2em] uppercase text-slate-500">Jenis</TableHead>
              <TableHead className="font-mono text-[10px] tracking-[0.2em] uppercase text-slate-500">Periode</TableHead>
              <TableHead className="font-mono text-[10px] tracking-[0.2em] uppercase text-slate-500">Hari</TableHead>
              <TableHead className="font-mono text-[10px] tracking-[0.2em] uppercase text-slate-500">Lampiran</TableHead>
              <TableHead className="font-mono text-[10px] tracking-[0.2em] uppercase text-slate-500">Status</TableHead>
              <TableHead className="w-36 text-right font-mono text-[10px] tracking-[0.2em] uppercase text-slate-500">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(() => {
              const filtered = items.filter(c => {
                if (statusFilter !== "all" && c.status !== statusFilter) return false;
                if (searchText.trim()) {
                  const q = searchText.trim().toLowerCase();
                  if (!String(c.pegawai?.nama || "").toLowerCase().includes(q) && !String(c.jenis || "").toLowerCase().includes(q)) return false;
                }
                return true;
              });
              if (filtered.length === 0) {
                return <TableRow><TableCell colSpan={7} className="text-center py-8 text-slate-400 font-mono text-xs">Belum ada pengajuan.</TableCell></TableRow>;
              }
              return filtered.map(c => {
                const st = STATUS[c.status] || { label: c.status, c: "" };
                const isSakitItem = SAKIT_JENIS.includes(c.jenis);
                return (
                  <TableRow key={c.id} className="border-[#E4E4E7] hover:bg-slate-50">
                    {!isPegawai && <TableCell>{c.pegawai?.nama || "-"}</TableCell>}
                    <TableCell className="font-medium">
                      <span>{c.jenis}</span>
                      {c.is_mendadak && <span className="ml-1.5 px-1.5 py-0.5 rounded-sm bg-amber-100 text-amber-900 font-mono text-[9px] uppercase">&lt;3H</span>}
                    </TableCell>
                    <TableCell className="text-sm font-mono">{c.tanggal_mulai} → {c.tanggal_selesai}</TableCell>
                    <TableCell className="text-sm font-mono">{c.jumlah_hari}</TableCell>
                    <TableCell className="text-xs">
                      {c.lampiran_path ? (
                        <button type="button" onClick={() => openLampiran(c.lampiran_path)} className="text-[#047857] hover:underline font-mono inline-flex items-center gap-1">
                          <FileText size={13} weight="bold" /> Lihat
                        </button>
                      ) : isSakitItem && c.status !== "rejected" ? (
                        <div className="space-y-1">
                          <span className="text-rose-700 font-mono text-[11px] block">Belum Upload SD</span>
                          {(canManageCuti || c.pegawai_id === user?.employee_id) && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={uploadingSdId === c.id}
                              onClick={() => triggerUploadSuratDokter(c.id)}
                              className="h-6 px-2 text-[10px] rounded-sm border-[#047857] text-[#047857]"
                              data-testid={`upload-sd-row-${c.id}`}
                            >
                              <UploadSimple size={11} className="mr-1" />
                              {uploadingSdId === c.id ? "..." : "Upload SD"}
                            </Button>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400 font-mono">-</span>
                      )}
                    </TableCell>
                    <TableCell><Badge variant="outline" className={`rounded-sm text-[9px] font-mono uppercase tracking-wider ${st.c}`}>{st.label}</Badge></TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-col items-end gap-1">
                        {canApproveKabid && c.status === "pending_kabid" && (
                          <>
                          <p className="text-[9px] font-mono uppercase tracking-wider text-slate-400 mb-1">Tahap 2 — Kabid SDM</p>
                          <div className="flex gap-1 justify-end">
                            <Button size="sm" onClick={() => approveKabid(c.id, true)} className="rounded-sm bg-[#16A34A] hover:bg-[#15803d] h-7 text-[10px]" data-testid={`kabid-approve-${c.id}`}>Setujui</Button>
                            <Button size="sm" variant="outline" onClick={() => approveKabid(c.id, false)} className="rounded-sm border-[#DC2626] text-[#DC2626] h-7 text-[10px]" data-testid={`kabid-reject-${c.id}`}>Tolak</Button>
                          </div>
                          </>
                        )}
                        {canManageCuti && (
                          <Button size="sm" variant="ghost" onClick={() => removeCuti(c)} data-testid={`cuti-delete-${c.id}`} className="h-7 text-[10px] text-slate-500 hover:text-[#DC2626]">
                            <Trash size={12} weight="bold" className="mr-1" />Hapus
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              });
            })()}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
