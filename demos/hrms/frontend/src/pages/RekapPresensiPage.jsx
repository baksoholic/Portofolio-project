import { useCallback, useEffect, useMemo, useState } from "react";
import { api, BACKEND_URL } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ClockCountdown, DownloadSimple, MagnifyingGlass, Table as TableIcon, CalendarBlank } from "@phosphor-icons/react";
import RekapKeterlambatanCard from "@/components/RekapKeterlambatanCard";
import PresensiPolicyNotice from "@/components/PresensiPolicyNotice";

export default function RekapPresensiPage() {
  const { user } = useAuth();
  const isFullAdmin = ["admin", "kabid_sdm", "viewer"].includes(user?.role) && user?.employee_scope !== "unit";
  const isUnitHead = user?.role === "kepala_unit" || user?.role === "kabid_pendidikan" || user?.employee_scope === "unit";
  const hasEmployeeId = Boolean(user?.employee_id);
  const [viewMode, setViewMode] = useState(isFullAdmin ? "all" : isUnitHead ? "unit" : "self");

  const now = useMemo(() => new Date(), []);
  const defaultTpYear = useMemo(() => (now.getMonth() + 1 >= 7 ? now.getFullYear() : now.getFullYear() - 1), [now]);

  const [periodeType, setPeriodeType] = useState("tp");
  const [tahun, setTahun] = useState(String(defaultTpYear));
  const [unit, setUnit] = useState("all");
  const [statusPegawai, setStatusPegawai] = useState("all");
  const [search, setSearch] = useState("");
  const [showMinutesInCells, setShowMinutesInCells] = useState(true);
  const [matrix, setMatrix] = useState(null);
  const [loading, setLoading] = useState(false);

  const forcedScope = viewMode === "self" ? "self" : isUnitHead ? "unit" : null;

  const loadMatrix = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        periode_type: periodeType,
        tahun: Number(tahun) || defaultTpYear,
      };
      if (unit && unit !== "all") params.unit = unit;
      if (statusPegawai && statusPegawai !== "all") params.status_kepegawaian = statusPegawai;
      if (search.trim()) params.search = search.trim();
      if (forcedScope) params.scope = forcedScope;
      const { data } = await api.get("/presensi/rekap-periode-gaji", { params });
      setMatrix(data);
    } catch {
      setMatrix(null);
    } finally {
      setLoading(false);
    }
  }, [periodeType, tahun, unit, statusPegawai, search, forcedScope, defaultTpYear]);

  useEffect(() => {
    const t = setTimeout(() => { loadMatrix(); }, search ? 250 : 0);
    return () => clearTimeout(t);
  }, [loadMatrix, search]);

  const exportMatrixUrl = useMemo(() => {
    const qs = new URLSearchParams();
    qs.set("periode_type", periodeType);
    qs.set("tahun", String(Number(tahun) || defaultTpYear));
    if (unit && unit !== "all") qs.set("unit", unit);
    if (statusPegawai && statusPegawai !== "all") qs.set("status_kepegawaian", statusPegawai);
    if (search.trim()) qs.set("search", search.trim());
    if (forcedScope) qs.set("scope", forcedScope);
    return `${BACKEND_URL}/api/presensi/rekap-periode-gaji/export?${qs.toString()}`;
  }, [periodeType, tahun, unit, statusPegawai, search, forcedScope, defaultTpYear]);

  const yearOptions = useMemo(() => {
    const cur = now.getFullYear();
    return [cur - 2, cur - 1, cur, cur + 1].map(String);
  }, [now]);

  const scope = matrix?.scope || forcedScope || "self";
  const sm = matrix?.summary || {
    total_pegawai: 0,
    total_hadir: 0,
    total_terlambat: 0,
    total_menit_terlambat: 0,
  };

  return (
    <div className="p-4 sm:p-8 lg:p-10 max-w-[1600px]">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-mono tracking-[0.3em] uppercase text-[#047857] mb-1.5">/ Rekap Presensi</p>
          <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight">
            {scope === "self" ? "Rekap Presensi & Keterlambatan Saya" : "Rekap Presensi Keterlambatan"}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Matriks keterlambatan per periode gaji beserta akumulasi menit keterlambatan.
          </p>
        </div>

        {(isFullAdmin || isUnitHead) && hasEmployeeId && (
          <div className="inline-flex rounded-sm border border-[#E4E4E7] bg-white p-0.5">
            <button
              type="button"
              data-testid="rekap-scope-main"
              onClick={() => setViewMode(isFullAdmin ? "all" : "unit")}
              className={`px-3 py-1.5 text-xs font-mono rounded-sm transition-colors ${viewMode !== "self" ? "bg-[#047857] text-white" : "text-slate-600 hover:text-slate-900"}`}
            >
              {isFullAdmin ? "Seluruh Data" : `Unit ${user?.unit || ""}`}
            </button>
            <button
              type="button"
              data-testid="rekap-scope-self"
              onClick={() => setViewMode("self")}
              className={`px-3 py-1.5 text-xs font-mono rounded-sm transition-colors ${viewMode === "self" ? "bg-[#047857] text-white" : "text-slate-600 hover:text-slate-900"}`}
            >
              Presensi Saya
            </button>
          </div>
        )}
      </div>

      <PresensiPolicyNotice mode="inline" />

      <Tabs defaultValue="matriks" className="w-full">
        <TabsList className="bg-white rounded-sm border border-[#E4E4E7] p-1 h-auto flex-wrap mb-5">
          <TabsTrigger value="matriks" data-testid="tab-rekap-matriks" className="rounded-sm text-xs font-mono uppercase tracking-wider data-[state=active]:bg-[#047857] data-[state=active]:text-white">
            <TableIcon size={14} weight="bold" className="mr-1.5" /> Matriks Periode Gaji
          </TabsTrigger>
          <TabsTrigger value="detail" data-testid="tab-rekap-detail" className="rounded-sm text-xs font-mono uppercase tracking-wider data-[state=active]:bg-[#047857] data-[state=active]:text-white">
            <CalendarBlank size={14} weight="bold" className="mr-1.5" /> Detail Bulanan / Tahunan
          </TabsTrigger>
        </TabsList>

        <TabsContent value="matriks" className="mt-0">
          <Card className="rounded-sm border border-[#E4E4E7] shadow-none bg-white p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <ClockCountdown size={18} weight="bold" className="text-[#38761D]" />
                <span className="font-display text-base font-bold text-slate-900">
                  Rekap Keterlambatan Periode Gaji — {matrix?.periode_label || `TP ${tahun}-${Number(tahun) + 1}`}
                </span>
              </div>
              <Button
                variant="outline"
                size="sm"
                data-testid="export-rekap-periode-btn"
                onClick={() => window.open(exportMatrixUrl, "_blank")}
                className="rounded-sm h-8 text-xs"
              >
                <DownloadSimple size={13} weight="bold" className="mr-1.5" /> Export Excel
              </Button>
            </div>

            {/* Filter Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-4 p-3 rounded-sm bg-slate-50/70 border border-[#E4E4E7]">
              <div>
                <label htmlFor="matrix-periode-type" className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block mb-1">Jenis Periode</label>
                <Select value={periodeType} onValueChange={setPeriodeType}>
                  <SelectTrigger id="matrix-periode-type" data-testid="matrix-periode-type" className="rounded-sm h-9 bg-white text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tp">Tahun Pelajaran (Jul–Jun)</SelectItem>
                    <SelectItem value="kalender">Tahun Kalender (Jan–Des)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label htmlFor="matrix-tahun" className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block mb-1">
                  {periodeType === "tp" ? "Tahun Pelajaran" : "Tahun"}
                </label>
                <Select value={tahun} onValueChange={setTahun}>
                  <SelectTrigger id="matrix-tahun" data-testid="matrix-tahun" className="rounded-sm h-9 bg-white font-mono text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {yearOptions.map((y) => (
                      <SelectItem key={y} value={y}>
                        {periodeType === "tp" ? `TP ${y}-${Number(y) + 1}` : y}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {(scope === "all" || (scope === "unit" && (matrix?.available_units?.length || 0) > 1)) && (
                <div>
                  <label htmlFor="matrix-unit" className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block mb-1">Unit Kerja</label>
                  <Select value={unit} onValueChange={setUnit}>
                    <SelectTrigger id="matrix-unit" data-testid="matrix-unit" className="rounded-sm h-9 bg-white text-xs">
                      <SelectValue placeholder="Semua Unit" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{scope === "unit" ? "Semua Unit Diizinkan" : "Semua Unit"}</SelectItem>
                      {(matrix?.available_units || []).map((u) => (
                        <SelectItem key={u} value={u}>{u}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {scope !== "self" && (
                <>
                  <div>
                    <label htmlFor="matrix-status" className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block mb-1">Status</label>
                    <Select value={statusPegawai} onValueChange={setStatusPegawai}>
                      <SelectTrigger id="matrix-status" data-testid="matrix-status" className="rounded-sm h-9 bg-white text-xs">
                        <SelectValue placeholder="Semua Status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Semua Status</SelectItem>
                        {(matrix?.available_statuses || []).map((st) => (
                          <SelectItem key={st} value={st}>{st}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label htmlFor="matrix-search" className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block mb-1">Cari Pegawai / Jabatan</label>
                    <div className="relative">
                      <MagnifyingGlass size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
                      <Input
                        id="matrix-search"
                        data-testid="matrix-search"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Nama, NIP, Jabatan..."
                        className="rounded-sm h-9 pl-8 bg-white text-xs"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Summary KPI + Toggle Menit */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                <span className="px-2.5 py-1 rounded-sm bg-slate-100 text-slate-700">
                  Pegawai: <strong>{sm.total_pegawai}</strong>
                </span>
                <span className="px-2.5 py-1 rounded-sm bg-slate-100 text-slate-700">
                  Total Hadir: <strong>{sm.total_hadir}</strong>
                </span>
                <span className="px-2.5 py-1 rounded-sm bg-red-50 text-[#DC2626] border border-red-200">
                  Total Terlambat: <strong>{sm.total_terlambat}</strong>
                </span>
                <span className="px-2.5 py-1 rounded-sm bg-amber-50 text-[#B45309] border border-amber-200">
                  Akumulasi Menit: <strong>{sm.total_menit_terlambat} mnt</strong>
                </span>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showMinutesInCells}
                  onChange={(e) => setShowMinutesInCells(e.target.checked)}
                  className="h-4 w-4 rounded-sm border-slate-300 text-[#38761D] focus:ring-[#38761D]"
                />
                <span>Tampilkan menit di tiap kolom periode</span>
              </label>
            </div>

            {/* Matrix Table matching Screenshot */}
            {loading && !matrix ? (
              <p className="text-xs font-mono text-slate-400 py-8 text-center">Memuat matriks keterlambatan...</p>
            ) : !matrix?.rows?.length ? (
              <p className="text-xs font-mono text-slate-400 py-8 text-center border border-dashed border-[#E4E4E7] rounded-sm">
                Tidak ada data pegawai/presensi sesuai filter.
              </p>
            ) : (
              <div className="overflow-x-auto border border-slate-400 rounded-sm">
                <table className="w-full border-collapse text-xs" data-testid="rekap-periode-gaji-table">
                  <thead>
                    <tr className="bg-[#38761D] text-white font-bold uppercase tracking-wide">
                      <th rowSpan={2} className="border border-slate-300 px-2 py-2 text-center w-10 sticky left-0 bg-[#38761D] z-20">NO</th>
                      <th rowSpan={2} className="border border-slate-300 px-3 py-2 text-left min-w-[200px] sticky left-10 bg-[#38761D] z-20">NAMA</th>
                      <th rowSpan={2} className="border border-slate-300 px-2 py-2 text-center min-w-[70px]">STATUS</th>
                      <th rowSpan={2} className="border border-slate-300 px-3 py-2 text-left min-w-[170px]">
                        JABATAN
                        <span className="block text-[10px] font-normal opacity-90">{matrix.periode_label}</span>
                      </th>
                      <th colSpan={matrix.periods.length} className="border border-slate-300 px-2 py-1.5 text-center">
                        KETERLAMBATAN (PER PERIODE GAJI)
                      </th>
                      <th rowSpan={2} className="border border-slate-300 px-2.5 py-2 text-center min-w-[72px] bg-[#274E13]">
                        TOTAL<br />TELAT
                      </th>
                      <th rowSpan={2} className="border border-slate-300 px-2.5 py-2 text-center min-w-[90px] bg-[#274E13]">
                        AKUMULASI<br />MENIT
                      </th>
                    </tr>
                    <tr className="bg-[#38761D] text-white font-bold text-[10px]">
                      {matrix.periods.map((p) => (
                        <th
                          key={p.key}
                          title={`${p.tanggal_mulai} s/d ${p.tanggal_selesai}`}
                          className="border border-slate-300 px-1.5 py-1.5 text-center min-w-[68px] whitespace-nowrap"
                        >
                          {p.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {matrix.rows.map((r) => (
                      <tr key={r.pegawai_id} className="hover:bg-emerald-50/40 bg-white">
                        <td className="border border-slate-300 px-2 py-1.5 text-center font-mono text-slate-600 sticky left-0 bg-white z-10">{r.no}</td>
                        <td className="border border-slate-300 px-3 py-1.5 font-medium text-slate-900 sticky left-10 bg-white z-10 uppercase">
                          {r.nama}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center font-mono text-[11px] text-slate-700">{r.status_kepegawaian}</td>
                        <td className="border border-slate-300 px-3 py-1.5 text-slate-700 uppercase">{r.jabatan}</td>
                        {r.cells.map((c) => (
                          <td
                            key={c.key}
                            className={`border border-slate-300 px-1.5 py-1.5 text-center font-mono ${c.terlambat > 0 ? "text-[#DC2626] font-semibold bg-red-50/30" : c.hadir > 0 ? "text-slate-700" : "text-slate-300"}`}
                          >
                            {c.hadir > 0 || c.terlambat > 0 ? (
                              <>
                                <span>{c.terlambat}</span>
                                {showMinutesInCells && c.menit > 0 && (
                                  <span className="block text-[9px] font-normal text-amber-700">{c.menit}m</span>
                                )}
                              </>
                            ) : ""}
                          </td>
                        ))}
                        <td className={`border border-slate-300 px-2 py-1.5 text-center font-mono font-bold ${r.total_terlambat > 0 ? "text-[#DC2626] bg-red-50/50" : "text-slate-500 bg-slate-50/50"}`}>
                          {r.total_terlambat}
                        </td>
                        <td className={`border border-slate-300 px-2 py-1.5 text-center font-mono font-bold ${r.total_menit_terlambat > 0 ? "text-[#B45309] bg-amber-50/50" : "text-slate-500 bg-slate-50/50"}`}>
                          {r.total_menit_terlambat} <span className="text-[10px] font-normal">mnt</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100 font-bold text-slate-800">
                      <td colSpan={4} className="border border-slate-300 px-3 py-2 text-right uppercase text-[11px]">
                        Total Keseluruhan
                      </td>
                      {matrix.period_totals.map((pt) => (
                        <td key={pt.key} className="border border-slate-300 px-1.5 py-1.5 text-center font-mono text-[11px]">
                          <span>{pt.terlambat}</span>
                          {showMinutesInCells && pt.menit > 0 && (
                            <span className="block text-[9px] font-normal text-amber-700">{pt.menit}m</span>
                          )}
                        </td>
                      ))}
                      <td className="border border-slate-300 px-2 py-1.5 text-center font-mono text-[#DC2626]">
                        {sm.total_terlambat}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-center font-mono text-[#B45309]">
                        {sm.total_menit_terlambat} <span className="text-[10px] font-normal">mnt</span>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="detail" className="mt-0">
          <RekapKeterlambatanCard forcedScope={forcedScope} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
