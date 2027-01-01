import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  ArrowLeft, Check, CaretUpDown, Plus, Trash, MagicWand, FloppyDisk,
  PencilSimple, Printer, Gauge, Clock, ListChecks,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { ABK_STATUS_BADGE } from "./AbkListPage";

const EMPTY_TASK = () => ({
  key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  task_name: "",
  output_unit: "",
  norm_time_minutes: 0,
  annual_volume: 0,
});

function computePreview(tasks, effectiveHoursPerYear) {
  const eff = Number(effectiveHoursPerYear) > 0 ? Number(effectiveHoursPerYear) : 1250;
  let totalMinutes = 0;
  for (const t of tasks) {
    const norm = Number(t.norm_time_minutes) || 0;
    const vol = Number(t.annual_volume) || 0;
    totalMinutes += norm * vol;
  }
  totalMinutes = Math.round(totalMinutes * 100) / 100;
  const totalHours = Math.round((totalMinutes / 60) * 100) / 100;
  const rawFte = (totalMinutes / 60) / eff;
  const fteScore = Math.round(rawFte * 100) / 100;

  let statusLabel = "Ideal";
  if (rawFte < 0.85) statusLabel = "Kurang";
  else if (rawFte > 1.15) statusLabel = "Berlebih";

  return { totalMinutes, totalHours, fteScore, statusLabel, effectiveHours: eff };
}

export default function AbkFormPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const isNew = !id;
  const isEditMode = isNew || location.pathname.endsWith("/edit");

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);

  const [employees, setEmployees] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [empOpen, setEmpOpen] = useState(false);

  const [employeeId, setEmployeeId] = useState("");
  const [period, setPeriod] = useState("2026/2027");
  const [effectiveHours, setEffectiveHours] = useState(1250);
  const [notes, setNotes] = useState("");
  const [tasks, setTasks] = useState([EMPTY_TASK()]);

  const [assessmentMeta, setAssessmentMeta] = useState(null);

  const [tplDialogOpen, setTplDialogOpen] = useState(false);
  const [confirmModeTpl, setConfirmModeTpl] = useState(null);

  useEffect(() => {
    const loadMaster = async () => {
      try {
        const [eRes, tRes] = await Promise.all([
          api.get("/abk/employees"),
          api.get("/abk/templates"),
        ]);
        setEmployees(eRes.data || []);
        setTemplates(tRes.data || []);
      } catch (e) {
        toast.error(e.response?.data?.detail || "Gagal memuat daftar pegawai & template");
      }
    };
    loadMaster();
  }, []);

  useEffect(() => {
    if (isNew) return;
    const loadDetail = async () => {
      setLoading(true);
      try {
        const { data } = await api.get(`/abk/assessments/${id}`);
        setAssessmentMeta(data);
        setEmployeeId(data.employee_id || "");
        setPeriod(data.period || "");
        setEffectiveHours(data.effective_hours_per_year || 1250);
        setNotes(data.notes || "");
        const loadedTasks = (data.tasks || []).map((tk, idx) => ({
          key: tk.id || `task-${idx}`,
          task_name: tk.task_name || "",
          output_unit: tk.output_unit || "",
          norm_time_minutes: tk.norm_time_minutes ?? 0,
          annual_volume: tk.annual_volume ?? 0,
        }));
        setTasks(loadedTasks.length > 0 ? loadedTasks : [EMPTY_TASK()]);
      } catch (e) {
        toast.error(e.response?.data?.detail || "Gagal memuat detail ABK");
        navigate("/abk");
      } finally {
        setLoading(false);
      }
    };
    loadDetail();
  }, [id, isNew, navigate]);

  const selectedEmployee = useMemo(
    () => employees.find((e) => e.id === employeeId) || null,
    [employees, employeeId]
  );

  const displayJabatan = selectedEmployee?.jabatan || assessmentMeta?.employee_jabatan || "-";
  const displayUnit = selectedEmployee?.unit || assessmentMeta?.employee_unit || "-";
  const displayNip = selectedEmployee?.nip || assessmentMeta?.employee_nip || "-";
  const displayNama = selectedEmployee?.nama || assessmentMeta?.employee_name || "";

  const metrics = useMemo(
    () => computePreview(tasks, effectiveHours),
    [tasks, effectiveHours]
  );
  const statusBadge = ABK_STATUS_BADGE[metrics.statusLabel] || ABK_STATUS_BADGE.Ideal;

  const updateTask = (key, field, value) => {
    setTasks((prev) =>
      prev.map((t) => (t.key === key ? { ...t, [field]: value } : t))
    );
  };

  const addTaskRow = () => {
    setTasks((prev) => [...prev, EMPTY_TASK()]);
  };

  const removeTaskRow = (key) => {
    setTasks((prev) => (prev.length <= 1 ? [EMPTY_TASK()] : prev.filter((t) => t.key !== key)));
  };

  const hasFilledTasks = tasks.some(
    (t) => t.task_name.trim() !== "" || Number(t.norm_time_minutes) > 0 || Number(t.annual_volume) > 0
  );

  const applyTemplate = (tpl, mode) => {
    const mapped = (tpl.tasks || []).map((tk, idx) => ({
      key: `tpl-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      task_name: tk.task_name || "",
      output_unit: tk.output_unit || "",
      norm_time_minutes: Number(tk.norm_time_minutes) || 0,
      annual_volume: Number(tk.annual_volume) || 0,
    }));

    if (mode === "replace") {
      setTasks(mapped.length > 0 ? mapped : [EMPTY_TASK()]);
      toast.success(`Template "${tpl.name}" dimuat (${mapped.length} baris tugas)`);
    } else {
      setTasks((prev) => {
        const cleanedPrev = prev.filter(
          (t) => t.task_name.trim() !== "" || Number(t.norm_time_minutes) > 0 || Number(t.annual_volume) > 0
        );
        return [...cleanedPrev, ...mapped];
      });
      toast.success(`${mapped.length} baris tugas dari "${tpl.name}" ditambahkan ke bawah`);
    }
    setConfirmModeTpl(null);
    setTplDialogOpen(false);
  };

  const handleSelectTemplate = (tpl) => {
    if (hasFilledTasks) {
      setConfirmModeTpl(tpl);
    } else {
      applyTemplate(tpl, "replace");
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!employeeId) return toast.error("Silakan pilih pegawai terlebih dahulu");
    if (!period.trim()) return toast.error("Periode wajib diisi");
    if (!Number(effectiveHours) || Number(effectiveHours) <= 0) {
      return toast.error("Jam kerja efektif/tahun harus lebih dari 0");
    }

    const validTasks = tasks.filter(
      (t) => t.task_name.trim() !== "" || t.output_unit.trim() !== "" || Number(t.norm_time_minutes) > 0 || Number(t.annual_volume) > 0
    );
    if (validTasks.length === 0) {
      return toast.error("Minimal harus mengisi 1 baris uraian tugas");
    }
    for (let i = 0; i < validTasks.length; i += 1) {
      const t = validTasks[i];
      if (!t.task_name.trim()) return toast.error(`Uraian tugas baris #${i + 1} wajib diisi`);
      if (!t.output_unit.trim()) return toast.error(`Satuan hasil baris #${i + 1} wajib diisi`);
      if (Number(t.norm_time_minutes) < 0 || Number(t.annual_volume) < 0) {
        return toast.error(`Norma waktu & volume baris #${i + 1} tidak boleh negatif`);
      }
    }

    const payload = {
      employee_id: employeeId,
      period: period.trim(),
      effective_hours_per_year: Number(effectiveHours),
      notes: notes.trim(),
      tasks: validTasks.map((t, idx) => ({
        task_name: t.task_name.trim(),
        output_unit: t.output_unit.trim(),
        norm_time_minutes: Number(t.norm_time_minutes) || 0,
        annual_volume: Number(t.annual_volume) || 0,
        sort_order: idx + 1,
      })),
    };

    setSaving(true);
    try {
      if (isNew) {
        const { data } = await api.post("/abk/assessments", payload);
        toast.success("Penilaian ABK berhasil disimpan");
        navigate(`/abk/${data.id}`);
      } else {
        const { data } = await api.put(`/abk/assessments/${id}`, payload);
        toast.success("Perubahan penilaian ABK berhasil disimpan");
        navigate(`/abk/${data.id}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.detail || "Gagal menyimpan data ABK");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-sm font-mono text-slate-500">
        Memuat detail penilaian ABK...
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button asChild type="button" variant="outline" size="icon" className="no-print h-9 w-9 rounded-sm">
            <Link to="/abk"><ArrowLeft size={16} /></Link>
          </Button>
          <div>
            <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#047857]">
              Analisis Beban Kerja (ABK)
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              {isNew ? "Tambah Penilaian ABK" : isEditMode ? "Edit Penilaian ABK" : "Detail Penilaian ABK"}
            </h1>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {!isNew && !isEditMode && (
            <>
              <Button type="button" variant="outline" size="sm" onClick={() => window.print()} className="rounded-sm h-9">
                <Printer size={16} className="mr-1.5" />
                Cetak / PDF
              </Button>
              <Button asChild type="button" size="sm" className="rounded-sm h-9 bg-[#047857] hover:bg-[#065f46] text-white">
                <Link to={`/abk/${id}/edit`}>
                  <PencilSimple size={16} className="mr-1.5" />
                  Edit ABK
                </Link>
              </Button>
            </>
          )}
          {isEditMode && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setTplDialogOpen(true)}
              data-testid="abk-load-template-btn"
              className="rounded-sm h-9 border-[#047857] text-[#047857] hover:bg-emerald-50"
            >
              <MagicWand size={16} weight="bold" className="mr-1.5" />
              Muat Template Jabatan
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Form Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* Employee & Period Info */}
          <Card className="rounded-sm border border-[#E4E4E7] shadow-none bg-white p-5 space-y-4">
            <div className="text-xs font-mono uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2">
              Identitas Pegawai &amp; Periode Penilaian
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <Label htmlFor="abk-employee-select" className="text-xs font-mono uppercase tracking-wider text-slate-600 block mb-1.5">
                  Nama Pegawai <span className="text-rose-600">*</span>
                </Label>
                {isEditMode ? (
                  <Popover open={empOpen} onOpenChange={setEmpOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        id="abk-employee-select"
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-expanded={empOpen}
                        data-testid="abk-employee-select"
                        className="w-full justify-between rounded-sm h-10 font-normal text-sm"
                      >
                        <span className="truncate">
                          {selectedEmployee
                            ? `${selectedEmployee.nama} (${selectedEmployee.nip}) — ${selectedEmployee.unit}`
                            : displayNama || "Cari & pilih nama pegawai..."}
                        </span>
                        <CaretUpDown size={15} className="ml-2 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0 rounded-sm" align="start">
                      <Command>
                        <CommandInput placeholder="Ketik nama, NIP, jabatan, atau unit..." />
                        <CommandList>
                          <CommandEmpty>Pegawai tidak ditemukan.</CommandEmpty>
                          <CommandGroup>
                            {employees.map((emp) => (
                              <CommandItem
                                key={emp.id}
                                value={`${emp.nama} ${emp.nip} ${emp.jabatan} ${emp.unit}`}
                                onSelect={() => {
                                  setEmployeeId(emp.id);
                                  setEmpOpen(false);
                                }}
                              >
                                <Check
                                  size={15}
                                  className={`mr-2 ${employeeId === emp.id ? "opacity-100 text-[#047857]" : "opacity-0"}`}
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="text-sm font-medium text-slate-900 truncate">{emp.nama}</div>
                                  <div className="text-[11px] font-mono text-slate-500 truncate">
                                    NIP: {emp.nip} · {emp.jabatan} · {emp.unit}
                                  </div>
                                </div>
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                ) : (
                  <Input id="abk-employee-select" value={`${displayNama} (NIP: ${displayNip})`} readOnly className="rounded-sm bg-slate-50 font-medium" />
                )}
              </div>

              <div>
                <Label htmlFor="abk-autofill-jabatan" className="text-xs font-mono uppercase tracking-wider text-slate-600 block mb-1.5">
                  Jabatan (Otomatis)
                </Label>
                <Input
                  id="abk-autofill-jabatan"
                  value={displayJabatan}
                  readOnly
                  data-testid="abk-autofill-jabatan"
                  className="rounded-sm bg-slate-50 text-slate-700"
                />
              </div>

              <div>
                <Label htmlFor="abk-autofill-unit" className="text-xs font-mono uppercase tracking-wider text-slate-600 block mb-1.5">
                  Unit Kerja (Otomatis)
                </Label>
                <Input
                  id="abk-autofill-unit"
                  value={displayUnit}
                  readOnly
                  data-testid="abk-autofill-unit"
                  className="rounded-sm bg-slate-50 text-slate-700"
                />
              </div>

              <div>
                <Label htmlFor="abk-period" className="text-xs font-mono uppercase tracking-wider text-slate-600 block mb-1.5">
                  Periode Penilaian <span className="text-rose-600">*</span>
                </Label>
                <Input
                  id="abk-period"
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  readOnly={!isEditMode}
                  placeholder="Misal: 2026/2027 atau Semester Ganjil 2026"
                  className={`rounded-sm ${!isEditMode ? "bg-slate-50" : ""}`}
                />
              </div>

              <div>
                <Label htmlFor="abk-effective-hours" className="text-xs font-mono uppercase tracking-wider text-slate-600 block mb-1.5">
                  Jam Kerja Efektif / Tahun (Jam)
                </Label>
                <Input
                  id="abk-effective-hours"
                  type="number"
                  min={1}
                  step="1"
                  value={effectiveHours}
                  onChange={(e) => setEffectiveHours(e.target.value)}
                  readOnly={!isEditMode}
                  className={`rounded-sm font-mono ${!isEditMode ? "bg-slate-50" : ""}`}
                />
              </div>

              <div className="md:col-span-2">
                <Label htmlFor="abk-notes" className="text-xs font-mono uppercase tracking-wider text-slate-600 block mb-1.5">
                  Catatan / Keterangan
                </Label>
                <Textarea
                  id="abk-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  readOnly={!isEditMode}
                  rows={2}
                  placeholder="Catatan tambahan terkait beban kerja atau tugas tambahan pegawai..."
                  className={`rounded-sm ${!isEditMode ? "bg-slate-50" : ""}`}
                />
              </div>
            </div>
          </Card>

          {/* Dynamic Task Table */}
          <Card className="rounded-sm border border-[#E4E4E7] shadow-none bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <ListChecks size={18} weight="bold" className="text-[#047857]" />
                <span className="text-xs font-mono uppercase tracking-wider text-slate-700 font-semibold">
                  Uraian Tugas &amp; Perhitungan Norma Waktu ({tasks.length} Baris)
                </span>
              </div>
              {isEditMode && (
                <Button type="button" variant="outline" size="sm" onClick={addTaskRow} className="no-print rounded-sm h-8 text-xs">
                  <Plus size={14} weight="bold" className="mr-1" />
                  Tambah Baris Tugas
                </Button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-[11px] font-mono uppercase tracking-wider text-slate-500">
                    <th className="py-2 pr-2 w-8">#</th>
                    <th className="py-2 px-2 min-w-[220px]">Uraian Tugas / Kegiatan</th>
                    <th className="py-2 px-2 min-w-[130px]">Satuan Hasil</th>
                    <th className="py-2 px-2 w-28 text-right">Norma (Mnt)</th>
                    <th className="py-2 px-2 w-24 text-right">Vol / Thn</th>
                    <th className="py-2 px-2 w-28 text-right">Total (Mnt)</th>
                    {isEditMode && <th className="no-print py-2 pl-2 w-10"></th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tasks.map((t, idx) => {
                    const rowTotal = Math.round(((Number(t.norm_time_minutes) || 0) * (Number(t.annual_volume) || 0)) * 100) / 100;
                    return (
                      <tr key={t.key} className="align-top">
                        <td className="py-2.5 pr-2 font-mono text-xs text-slate-400">{idx + 1}</td>
                        <td className="py-2 px-1.5">
                          {isEditMode ? (
                            <Textarea
                              value={t.task_name}
                              onChange={(e) => updateTask(t.key, "task_name", e.target.value)}
                              rows={2}
                              placeholder="Uraian tugas..."
                              className="rounded-sm text-xs min-h-[54px] resize-y"
                            />
                          ) : (
                            <div className="text-sm text-slate-800 whitespace-pre-wrap">{t.task_name}</div>
                          )}
                        </td>
                        <td className="py-2 px-1.5">
                          {isEditMode ? (
                            <Input
                              value={t.output_unit}
                              onChange={(e) => updateTask(t.key, "output_unit", e.target.value)}
                              placeholder="Dokumen / JP"
                              className="rounded-sm text-xs h-9"
                            />
                          ) : (
                            <div className="text-xs font-mono text-slate-600">{t.output_unit}</div>
                          )}
                        </td>
                        <td className="py-2 px-1.5">
                          {isEditMode ? (
                            <Input
                              type="number"
                              min={0}
                              step="any"
                              value={t.norm_time_minutes}
                              onChange={(e) => updateTask(t.key, "norm_time_minutes", e.target.value)}
                              className="rounded-sm text-xs h-9 text-right font-mono"
                            />
                          ) : (
                            <div className="text-right font-mono text-xs text-slate-700">{t.norm_time_minutes}</div>
                          )}
                        </td>
                        <td className="py-2 px-1.5">
                          {isEditMode ? (
                            <Input
                              type="number"
                              min={0}
                              step="any"
                              value={t.annual_volume}
                              onChange={(e) => updateTask(t.key, "annual_volume", e.target.value)}
                              className="rounded-sm text-xs h-9 text-right font-mono"
                            />
                          ) : (
                            <div className="text-right font-mono text-xs text-slate-700">{t.annual_volume}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {rowTotal.toLocaleString("id-ID")}
                          <div className="text-[10px] font-normal text-slate-400">
                            {(rowTotal / 60).toFixed(1)} jam
                          </div>
                        </td>
                        {isEditMode && (
                          <td className="no-print py-2 pl-1 text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeTaskRow(t.key)}
                              className="h-8 w-8 rounded-sm text-rose-500 hover:text-rose-700 hover:bg-rose-50"
                              title="Hapus Baris"
                            >
                              <Trash size={15} />
                            </Button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {isEditMode && (
              <div className="no-print pt-2 flex justify-between items-center">
                <Button type="button" variant="outline" size="sm" onClick={addTaskRow} className="rounded-sm text-xs">
                  <Plus size={14} weight="bold" className="mr-1" />
                  Tambah Baris Tugas
                </Button>
                <span className="text-xs text-slate-400 font-mono">
                  Total Menit = Norma Waktu × Volume/Tahun
                </span>
              </div>
            )}
          </Card>
        </div>

        {/* Sticky Summary Panel */}
        <div className="lg:col-span-4 lg:sticky lg:top-6 space-y-4">
          <Card className="rounded-sm border border-[#E4E4E7] shadow-none bg-white p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Gauge size={18} weight="bold" className="text-[#047857]" />
                <span className="text-xs font-mono uppercase tracking-wider font-semibold text-slate-700">
                  Ringkasan Beban Kerja
                </span>
              </div>
              <Badge variant="outline" className={`rounded-sm text-[11px] font-mono ${statusBadge.cls}`}>
                {statusBadge.label}
              </Badge>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-sm p-4 text-center">
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">
                Skor FTE (Kebutuhan Pegawai)
              </div>
              <div
                data-testid="abk-fte-score"
                className="font-display text-4xl font-bold text-slate-900 tabular-nums mt-1"
              >
                {metrics.fteScore.toFixed(2)}
              </div>
              <div className="mt-3 h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    metrics.statusLabel === "Kurang"
                      ? "bg-sky-500"
                      : metrics.statusLabel === "Berlebih"
                        ? "bg-rose-500"
                        : "bg-[#047857]"
                  }`}
                  style={{ width: `${Math.min(100, Math.round((metrics.fteScore / 1.5) * 100))}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] font-mono text-slate-400 mt-1">
                <span>0.00</span>
                <span>0.85 (Ideal)</span>
                <span>1.15</span>
                <span>1.50+</span>
              </div>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
                <span className="text-slate-500 flex items-center gap-1.5">
                  <Clock size={15} /> Total Waktu (Menit/Thn)
                </span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {metrics.totalMinutes.toLocaleString("id-ID")} mnt
                </span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Total Beban Kerja (Jam/Thn)</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {metrics.totalHours.toLocaleString("id-ID")} jam
                </span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Jam Efektif / Tahun</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {metrics.effectiveHours.toLocaleString("id-ID")} jam
                </span>
              </div>
            </div>

            <div className="text-[11px] text-slate-500 bg-slate-50 p-3 rounded-sm border border-slate-100 space-y-1">
              <div><strong>Kurang (Underload):</strong> FTE &lt; 0.85</div>
              <div><strong>Ideal:</strong> 0.85 &le; FTE &le; 1.15</div>
              <div><strong>Berlebih (Overload):</strong> FTE &gt; 1.15</div>
            </div>

            {isEditMode && (
              <div className="no-print pt-2 flex flex-col gap-2">
                <Button
                  type="submit"
                  disabled={saving}
                  data-testid="abk-save-btn"
                  className="w-full rounded-sm h-10 bg-[#047857] hover:bg-[#065f46] text-white"
                >
                  <FloppyDisk size={17} weight="bold" className="mr-1.5" />
                  {saving ? "Menyimpan..." : isNew ? "Simpan Penilaian ABK" : "Simpan Perubahan"}
                </Button>
                <Button asChild type="button" variant="outline" className="w-full rounded-sm h-9">
                  <Link to="/abk">Batal</Link>
                </Button>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Template Picker Dialog */}
      <Dialog open={tplDialogOpen} onOpenChange={setTplDialogOpen}>
        <DialogContent className="rounded-sm max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MagicWand size={18} weight="bold" className="text-[#047857]" />
              Muat Template Jabatan ABK
            </DialogTitle>
            <DialogDescription>
              Pilih template uraian tugas standar untuk mengisi tabel beban kerja secara otomatis.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 max-h-[60vh] overflow-y-auto">
            {templates.length === 0 ? (
              <div className="text-sm text-slate-500 py-6 text-center">Belum ada template aktif.</div>
            ) : (
              templates.map((tpl) => {
                const tplMins = (tpl.tasks || []).reduce(
                  (acc, tk) => acc + (Number(tk.norm_time_minutes) || 0) * (Number(tk.annual_volume) || 0),
                  0
                );
                return (
                  <Card
                    key={tpl.id}
                    className="rounded-sm border border-[#E4E4E7] p-4 hover:border-[#047857] transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="font-semibold text-sm text-slate-900">{tpl.name}</div>
                        <p className="text-xs text-slate-500">{tpl.description}</p>
                        <div className="flex items-center gap-2 pt-1 text-[11px] font-mono text-slate-600">
                          <Badge variant="outline" className="rounded-sm">{(tpl.tasks || []).length} Uraian Tugas</Badge>
                          <span>Estimasi: {(tplMins / 60).toFixed(1)} jam/tahun</span>
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleSelectTemplate(tpl)}
                        data-testid={`abk-tpl-${tpl.code}`}
                        className="rounded-sm bg-[#047857] hover:bg-[#065f46] text-white shrink-0"
                      >
                        Pilih
                      </Button>
                    </div>
                  </Card>
                );
              })
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setTplDialogOpen(false)} className="rounded-sm">
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Replace vs Append Confirmation */}
      <AlertDialog open={!!confirmModeTpl} onOpenChange={(o) => !o && setConfirmModeTpl(null)}>
        <AlertDialogContent className="rounded-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Sudah Ada Baris Uraian Tugas</AlertDialogTitle>
            <AlertDialogDescription>
              Tabel uraian tugas saat ini sudah berisi data. Apakah Anda ingin <strong>menimpa</strong> seluruh baris yang ada dengan template <strong>{confirmModeTpl?.name}</strong>, atau <strong>menambahkannya ke baris bawah</strong>?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-wrap gap-2">
            <AlertDialogCancel className="rounded-sm">Batal</AlertDialogCancel>
            <Button
              type="button"
              variant="outline"
              onClick={() => applyTemplate(confirmModeTpl, "append")}
              className="rounded-sm border-[#047857] text-[#047857]"
            >
              Tambahkan ke Baris Bawah
            </Button>
            <AlertDialogAction
              onClick={() => applyTemplate(confirmModeTpl, "replace")}
              className="rounded-sm bg-[#047857] hover:bg-[#065f46] text-white"
            >
              Timpa Baris yang Ada
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}
