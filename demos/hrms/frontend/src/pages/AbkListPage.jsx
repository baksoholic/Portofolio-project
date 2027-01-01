import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Plus, Eye, PencilSimple, Trash, Copy, MagnifyingGlass,
  FileXls, FileCsv, Printer, Gauge, Users, CheckCircle, Warning, ArrowDown,
} from "@phosphor-icons/react";
import { toast } from "sonner";

export const ABK_STATUS_BADGE = {
  Kurang: {
    label: "Kurang (Underload)",
    cls: "border-sky-300 bg-sky-50 text-sky-800",
  },
  Ideal: {
    label: "Ideal",
    cls: "border-emerald-300 bg-emerald-50 text-[#047857]",
  },
  Berlebih: {
    label: "Berlebih (Overload)",
    cls: "border-rose-300 bg-rose-50 text-rose-700",
  },
};

export default function AbkListPage() {
  const { user } = useAuth();
  const isKabidSdm = user?.role === "kabid_sdm";

  const [items, setItems] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [units, setUnits] = useState([]);
  const [summary, setSummary] = useState({ total: 0, ideal: 0, berlebih: 0, kurang: 0, avg_fte: 0 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [periodFilter, setPeriodFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [unitFilter, setUnitFilter] = useState("all");

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [dupTarget, setDupTarget] = useState(null);
  const [dupPeriod, setDupPeriod] = useState("");
  const [dupSaving, setDupSaving] = useState(false);

  const loadUnits = useCallback(async () => {
    try {
      const { data } = await api.get("/abk/units");
      setUnits(data || []);
    } catch {
      setUnits([]);
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (periodFilter !== "all") params.period = periodFilter;
      if (statusFilter !== "all") params.status_label = statusFilter;
      if (isKabidSdm && unitFilter !== "all") params.unit = unitFilter;
      if (search.trim()) params.search = search.trim();

      const { data } = await api.get("/abk/assessments", { params });
      setItems(data?.items || []);
      setPeriods(data?.periods || []);
      setSummary(data?.summary || { total: 0, ideal: 0, berlebih: 0, kurang: 0, avg_fte: 0 });
    } catch (e) {
      toast.error(e.response?.data?.detail || "Gagal memuat data ABK");
    } finally {
      setLoading(false);
    }
  }, [periodFilter, statusFilter, unitFilter, search, isKabidSdm]);

  useEffect(() => { loadUnits(); }, [loadUnits]);
  useEffect(() => { loadData(); }, [loadData]);

  const handleExport = async (type) => {
    try {
      const params = {};
      if (periodFilter !== "all") params.period = periodFilter;
      if (statusFilter !== "all") params.status_label = statusFilter;
      if (isKabidSdm && unitFilter !== "all") params.unit = unitFilter;
      if (search.trim()) params.search = search.trim();

      const res = await api.get(`/abk/export/${type}`, { params, responseType: "blob" });
      const ext = type === "excel" ? "xlsx" : "csv";
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = `Laporan_ABK_HRMS.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Laporan ABK (${ext.toUpperCase()}) berhasil diunduh`);
    } catch (e) {
      toast.error(e.response?.data?.detail || `Gagal mengekspor ${type.toUpperCase()}`);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/abk/assessments/${deleteTarget.id}`);
      toast.success("Data ABK berhasil dihapus");
      setDeleteTarget(null);
      loadData();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Gagal menghapus data ABK");
    }
  };

  const openDuplicate = (row) => {
    setDupTarget(row);
    setDupPeriod(`${row.period} (Salinan)`);
  };

  const handleDuplicate = async () => {
    if (!dupTarget) return;
    if (!dupPeriod.trim()) return toast.error("Periode baru wajib diisi");
    setDupSaving(true);
    try {
      await api.post(`/abk/assessments/${dupTarget.id}/duplicate`, {
        period: dupPeriod.trim(),
      });
      toast.success("Penilaian ABK berhasil diduplikasi");
      setDupTarget(null);
      loadData();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Gagal menduplikasi data ABK");
    } finally {
      setDupSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.2em] text-[#047857] mb-1">
            <Gauge size={14} weight="bold" />
            <span>Analisis Beban Kerja (ABK)</span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Dashboard &amp; Daftar Analisis Beban Kerja
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {isKabidSdm
              ? "Cakupan Akses: Seluruh Unit Kerja / Sekolah (Kabid SDM)"
              : `Cakupan Akses: Unit Kerja ${user?.unit || "-"} (Kepala Unit)`}
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => handleExport("excel")} className="rounded-sm h-9 text-xs">
            <FileXls size={16} weight="bold" className="mr-1.5 text-emerald-700" />
            Export Excel
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleExport("csv")} className="rounded-sm h-9 text-xs">
            <FileCsv size={16} weight="bold" className="mr-1.5 text-sky-700" />
            Export CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()} className="rounded-sm h-9 text-xs">
            <Printer size={16} weight="bold" className="mr-1.5 text-slate-700" />
            Cetak
          </Button>
          <Button asChild size="sm" className="rounded-sm h-9 bg-[#047857] hover:bg-[#065f46] text-white">
            <Link to="/abk/baru" data-testid="abk-add-btn">
              <Plus size={16} weight="bold" className="mr-1.5" />
              Tambah Penilaian ABK
            </Link>
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="rounded-sm border border-[#E4E4E7] shadow-none bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500">Total Pegawai Dinilai</span>
            <Users size={18} weight="bold" className="text-slate-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-display text-2xl font-bold text-slate-900 tabular-nums">{summary.total}</span>
            <span className="text-xs font-mono text-slate-500">Rata-rata FTE: <strong className="text-slate-800">{summary.avg_fte}</strong></span>
          </div>
        </Card>

        <Card className="rounded-sm border border-emerald-200 shadow-none bg-emerald-50/40 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#047857]">Ideal (0.85 – 1.15)</span>
            <CheckCircle size={18} weight="bold" className="text-[#047857]" />
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-[#047857] tabular-nums">{summary.ideal}</div>
        </Card>

        <Card className="rounded-sm border border-rose-200 shadow-none bg-rose-50/40 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-rose-700">Overload (&gt; 1.15)</span>
            <Warning size={18} weight="bold" className="text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-rose-700 tabular-nums">{summary.berlebih}</div>
        </Card>

        <Card className="rounded-sm border border-sky-200 shadow-none bg-sky-50/40 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-sky-700">Underload (&lt; 0.85)</span>
            <ArrowDown size={18} weight="bold" className="text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-sky-700 tabular-nums">{summary.kurang}</div>
        </Card>
      </div>

      {/* Filters */}
      <Card className="no-print rounded-sm border border-[#E4E4E7] shadow-none bg-white p-4">
        <div className={`grid grid-cols-1 gap-3 ${isKabidSdm ? "md:grid-cols-4" : "md:grid-cols-3"}`}>
          <div className="relative">
            <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama pegawai, NIP, jabatan..."
              className="pl-9 h-9 rounded-sm text-sm"
            />
          </div>

          <Select value={periodFilter} onValueChange={setPeriodFilter}>
            <SelectTrigger className="h-9 rounded-sm text-sm">
              <SelectValue placeholder="Semua Periode" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Periode</SelectItem>
              {periods.map((p) => (
                <SelectItem key={p} value={p}>{p}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-9 rounded-sm text-sm">
              <SelectValue placeholder="Semua Status Beban Kerja" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Status Beban Kerja</SelectItem>
              <SelectItem value="Ideal">Ideal (0.85 – 1.15)</SelectItem>
              <SelectItem value="Berlebih">Berlebih (Overload &gt; 1.15)</SelectItem>
              <SelectItem value="Kurang">Kurang (Underload &lt; 0.85)</SelectItem>
            </SelectContent>
          </Select>

          {isKabidSdm && (
            <Select value={unitFilter} onValueChange={setUnitFilter}>
              <SelectTrigger className="h-9 rounded-sm text-sm">
                <SelectValue placeholder="Semua Unit Kerja" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Unit Kerja</SelectItem>
                {units.map((u) => (
                  <SelectItem key={u.nama} value={u.nama}>{u.nama}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </Card>

      {/* Table */}
      <Card className="rounded-sm border border-[#E4E4E7] shadow-none bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                <TableHead className="font-mono text-[11px] uppercase tracking-wider">Pegawai</TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider">Jabatan</TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider">Unit Kerja</TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider">Periode</TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider text-right">Total Jam/Thn</TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider text-right">Nilai FTE</TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider">Status</TableHead>
                <TableHead className="no-print font-mono text-[11px] uppercase tracking-wider text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-10 text-sm text-slate-500 font-mono">
                    Memuat data ABK...
                  </TableCell>
                </TableRow>
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-10 text-sm text-slate-500">
                    Belum ada data penilaian ABK. Klik <strong>Tambah Penilaian ABK</strong> untuk membuat perhitungan baru.
                  </TableCell>
                </TableRow>
              ) : (
                items.map((row) => {
                  const st = ABK_STATUS_BADGE[row.status_label] || ABK_STATUS_BADGE.Ideal;
                  return (
                    <TableRow key={row.id} className="hover:bg-slate-50/60">
                      <TableCell>
                        <div className="font-medium text-slate-900 text-sm">{row.employee_name}</div>
                        <div className="text-[11px] font-mono text-slate-500">NIP: {row.employee_nip} · {row.task_count || 0} tugas</div>
                      </TableCell>
                      <TableCell className="text-sm text-slate-700">{row.employee_jabatan}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="rounded-sm text-[11px] font-mono border-slate-200 bg-slate-50 text-slate-700">
                          {row.employee_unit}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm font-mono text-slate-700">{row.period}</TableCell>
                      <TableCell className="text-right font-mono text-sm tabular-nums">
                        <div className="font-semibold text-slate-900">{Number(row.total_workload_hours || 0).toLocaleString("id-ID")} jam</div>
                        <div className="text-[11px] text-slate-400">{Number(row.total_workload_minutes || 0).toLocaleString("id-ID")} mnt</div>
                      </TableCell>
                      <TableCell className="text-right font-mono text-base font-bold text-slate-900 tabular-nums">
                        {Number(row.fte_score || 0).toFixed(2)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`rounded-sm text-[11px] font-mono ${st.cls}`}>
                          {st.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="no-print text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button asChild variant="ghost" size="icon" className="h-8 w-8 rounded-sm" title="Lihat Detail">
                            <Link to={`/abk/${row.id}`}><Eye size={16} /></Link>
                          </Button>
                          <Button asChild variant="ghost" size="icon" className="h-8 w-8 rounded-sm" title="Edit">
                            <Link to={`/abk/${row.id}/edit`}><PencilSimple size={16} /></Link>
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-sm" title="Duplikasi" onClick={() => openDuplicate(row)}>
                            <Copy size={16} />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-sm text-rose-600 hover:text-rose-700 hover:bg-rose-50" title="Hapus" onClick={() => setDeleteTarget(row)}>
                            <Trash size={16} />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent className="rounded-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Data ABK?</AlertDialogTitle>
            <AlertDialogDescription>
              Penilaian ABK untuk <strong>{deleteTarget?.employee_name}</strong> periode{" "}
              <strong>{deleteTarget?.period}</strong> beserta seluruh uraian tugasnya akan dihapus permanen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-sm">Batal</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="rounded-sm bg-rose-600 hover:bg-rose-700 text-white">
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Duplicate Dialog */}
      <Dialog open={!!dupTarget} onOpenChange={(o) => !o && setDupTarget(null)}>
        <DialogContent className="rounded-sm max-w-md">
          <DialogHeader>
            <DialogTitle>Duplikasi Penilaian ABK</DialogTitle>
            <DialogDescription>
              Buat salinan penilaian ABK <strong>{dupTarget?.employee_name}</strong> beserta seluruh uraian tugasnya ke periode baru.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="abk-dup-period" className="text-xs font-mono uppercase tracking-wider text-slate-600">Periode Baru</Label>
            <Input
              id="abk-dup-period"
              value={dupPeriod}
              onChange={(e) => setDupPeriod(e.target.value)}
              placeholder="Contoh: 2027/2028"
              className="rounded-sm"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDupTarget(null)} className="rounded-sm">Batal</Button>
            <Button onClick={handleDuplicate} disabled={dupSaving} className="rounded-sm bg-[#047857] hover:bg-[#065f46] text-white">
              {dupSaving ? "Menyimpan..." : "Duplikasi"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
