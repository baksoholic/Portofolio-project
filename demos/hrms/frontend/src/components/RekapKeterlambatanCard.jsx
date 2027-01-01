import { useCallback, useEffect, useMemo, useState } from "react";
import { api, BACKEND_URL } from "@/lib/api";
import { todayWIB, currentMonthYearWIB } from "@/lib/date";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ClockCountdown, DownloadSimple, MagnifyingGlass, Buildings, User, CalendarBlank } from "@phosphor-icons/react";

export default function RekapKeterlambatanCard({
  defaultBulan,
  forcedScope = null,
  reloadKey = 0,
  title = null,
}) {
  const { year: curYear } = useMemo(() => currentMonthYearWIB(), []);
  const [mode, setMode] = useState("bulanan");
  const [bulan, setBulan] = useState(() => defaultBulan || todayWIB().slice(0, 7));
  const [tahun, setTahun] = useState(String(curYear));
  const [unit, setUnit] = useState("all");
  const [search, setSearch] = useState("");
  const [onlyLate, setOnlyLate] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (defaultBulan) {
      setBulan(defaultBulan);
      setTahun(defaultBulan.slice(0, 4));
    }
  }, [defaultBulan]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { mode, only_late: onlyLate };
      if (mode === "bulanan") params.bulan = bulan;
      else params.tahun = Number(tahun) || curYear;
      if (unit && unit !== "all") params.unit = unit;
      if (search.trim()) params.search = search.trim();
      if (forcedScope) params.scope = forcedScope;
      const { data: res } = await api.get("/presensi/rekap-keterlambatan", { params });
      setData(res);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [mode, bulan, tahun, unit, search, onlyLate, forcedScope, curYear]);

  useEffect(() => {
    const timer = setTimeout(() => { load(); }, search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [load, reloadKey, search]);

  const exportUrl = useMemo(() => {
    const qs = new URLSearchParams();
    qs.set("mode", mode);
    if (mode === "bulanan") qs.set("bulan", bulan);
    else qs.set("tahun", String(Number(tahun) || curYear));
    if (unit && unit !== "all") qs.set("unit", unit);
    if (search.trim()) qs.set("search", search.trim());
    if (onlyLate) qs.set("only_late", "true");
    if (forcedScope) qs.set("scope", forcedScope);
    return `${BACKEND_URL}/api/presensi/rekap-keterlambatan/export?${qs.toString()}`;
  }, [mode, bulan, tahun, unit, search, onlyLate, forcedScope, curYear]);

  const scope = data?.scope || forcedScope || "self";
  const sm = data?.summary || {
    total_hadir: 0,
    total_terlambat: 0,
    persen_terlambat: 0,
    total_menit_terlambat: 0,
    jumlah_pegawai_terlambat: 0,
  };

  const yearOptions = useMemo(() => {
    return [curYear - 2, curYear - 1, curYear, curYear + 1].map(String);
  }, [curYear]);

  const scopeLabel =
    scope === "self"
      ? "Individual (Presensi Saya)"
      : scope === "unit"
        ? `Unit ${data?.unit_filter || ""}`
        : data?.unit_filter
          ? `Unit ${data.unit_filter}`
          : "Seluruh Unit";

  return (
    <Card className="rounded-sm border border-[#E4E4E7] shadow-none bg-white p-5 sm:p-6 mb-6" data-testid="rekap-keterlambatan-card">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <p className="text-[10px] font-mono tracking-[0.2em] uppercase text-[#047857] flex items-center gap-1.5">
            {scope === "self" ? <User size={13} weight="bold" /> : <Buildings size={13} weight="bold" />}
            {title || `Rekap Presensi Keterlambatan — ${scopeLabel}`}
          </p>
          <h3 className="font-display text-lg font-bold text-slate-900 mt-0.5 flex items-center gap-2">
            <ClockCountdown size={18} weight="bold" className="text-[#DC2626]" />
            {mode === "bulanan" ? `Periode Bulanan (${bulan})` : `Periode Tahunan (${tahun})`}
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-sm border border-[#E4E4E7] bg-slate-50 p-0.5">
            <button
              type="button"
              data-testid="rekap-mode-bulanan"
              onClick={() => setMode("bulanan")}
              className={`px-3 py-1 text-xs font-mono rounded-sm transition-colors ${mode === "bulanan" ? "bg-[#047857] text-white" : "text-slate-600 hover:text-slate-900"}`}
            >
              Bulanan
            </button>
            <button
              type="button"
              data-testid="rekap-mode-tahunan"
              onClick={() => setMode("tahunan")}
              className={`px-3 py-1 text-xs font-mono rounded-sm transition-colors ${mode === "tahunan" ? "bg-[#047857] text-white" : "text-slate-600 hover:text-slate-900"}`}
            >
              Tahunan
            </button>
          </div>
          <Button
            variant="outline"
            size="sm"
            data-testid="export-rekap-keterlambatan-btn"
            onClick={() => window.open(exportUrl, "_blank")}
            className="rounded-sm h-8 text-xs"
          >
            <DownloadSimple size={13} weight="bold" className="mr-1.5" /> Export Excel
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5 p-3 rounded-sm bg-slate-50/70 border border-[#E4E4E7]">
        {mode === "bulanan" ? (
          <div>
            <label htmlFor="rekap-filter-bulan" className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block mb-1">Bulan</label>
            <Input
              id="rekap-filter-bulan"
              type="month"
              data-testid="rekap-filter-bulan"
              value={bulan}
              onChange={(e) => e.target.value && setBulan(e.target.value)}
              className="rounded-sm h-9 bg-white font-mono text-xs"
            />
          </div>
        ) : (
          <div>
            <label htmlFor="rekap-filter-tahun" className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block mb-1">Tahun</label>
            <Select value={tahun} onValueChange={setTahun}>
              <SelectTrigger id="rekap-filter-tahun" data-testid="rekap-filter-tahun" className="rounded-sm h-9 bg-white font-mono text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {yearOptions.map((y) => (
                  <SelectItem key={y} value={y}>{y}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {(scope === "all" || (scope === "unit" && (data?.available_units?.length || 0) > 1)) && (
          <div>
            <label htmlFor="rekap-filter-unit" className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block mb-1">Unit Kerja</label>
            <Select value={unit} onValueChange={setUnit}>
              <SelectTrigger id="rekap-filter-unit" data-testid="rekap-filter-unit" className="rounded-sm h-9 bg-white text-xs">
                <SelectValue placeholder="Semua Unit" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{scope === "unit" ? "Semua Unit Diizinkan" : "Semua Unit"}</SelectItem>
                {(data?.available_units || []).map((u) => (
                  <SelectItem key={u} value={u}>{u}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {scope !== "self" && (
          <div>
            <label htmlFor="rekap-filter-search" className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block mb-1">Cari Pegawai</label>
            <div className="relative">
              <MagnifyingGlass size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
              <Input
                id="rekap-filter-search"
                data-testid="rekap-filter-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Nama atau NIP..."
                className="rounded-sm h-9 pl-8 bg-white text-xs"
              />
            </div>
          </div>
        )}

        <div className="flex items-end">
          <label className="inline-flex items-center gap-2 h-9 px-3 rounded-sm border border-[#E4E4E7] bg-white cursor-pointer text-xs text-slate-700 w-full">
            <input
              type="checkbox"
              data-testid="rekap-filter-only-late"
              checked={onlyLate}
              onChange={(e) => setOnlyLate(e.target.checked)}
              className="h-4 w-4 rounded-sm border-slate-300 text-[#047857] focus:ring-[#047857]"
            />
            <span>Hanya tampilkan yang terlambat</span>
          </label>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <div className="p-3.5 rounded-sm border border-[#E4E4E7] bg-slate-50/40">
          <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Total Kehadiran</p>
          <p className="font-mono text-2xl font-bold text-slate-900 mt-1" data-testid="rekap-kpi-hadir">{sm.total_hadir}</p>
        </div>
        <div className="p-3.5 rounded-sm border border-red-200 bg-red-50/40">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#DC2626]">Total Terlambat</p>
          <p className="font-mono text-2xl font-bold text-[#DC2626] mt-1" data-testid="rekap-kpi-terlambat">{sm.total_terlambat}</p>
        </div>
        <div className="p-3.5 rounded-sm border border-amber-200 bg-amber-50/40">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#D97706]">Persentase Telat</p>
          <p className="font-mono text-2xl font-bold text-[#D97706] mt-1" data-testid="rekap-kpi-persen">{sm.persen_terlambat}%</p>
        </div>
        <div className="p-3.5 rounded-sm border border-[#E4E4E7] bg-slate-50/40">
          <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Total Menit Telat</p>
          <p className="font-mono text-2xl font-bold text-slate-900 mt-1" data-testid="rekap-kpi-menit">{sm.total_menit_terlambat} <span className="text-xs font-normal text-slate-500">mnt</span></p>
        </div>
      </div>

      {loading && !data ? (
        <p className="text-xs font-mono text-slate-400 py-6 text-center">Memuat rekap keterlambatan...</p>
      ) : (
        <div className="space-y-6">
          {/* Tren Bulanan (khusus mode Tahunan) */}
          {mode === "tahunan" && data?.per_bulan?.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
                <CalendarBlank size={14} weight="bold" className="text-[#047857]" />
                Rekap Bulanan Tahun {tahun}
              </p>
              <div className="overflow-x-auto border border-[#E4E4E7] rounded-sm">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50/80">
                      <TableHead>Bulan</TableHead>
                      <TableHead className="text-right">Hadir</TableHead>
                      <TableHead className="text-right">Terlambat</TableHead>
                      <TableHead className="text-right">% Telat</TableHead>
                      <TableHead className="text-right">Menit Telat</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.per_bulan.map((b) => (
                      <TableRow key={b.bulan}>
                        <TableCell className="font-medium text-xs">{b.label} {tahun}</TableCell>
                        <TableCell className="text-right font-mono text-xs">{b.hadir}</TableCell>
                        <TableCell className={`text-right font-mono text-xs ${b.terlambat > 0 ? "text-[#DC2626] font-semibold" : "text-slate-400"}`}>{b.terlambat}</TableCell>
                        <TableCell className="text-right font-mono text-xs text-[#D97706]">{b.persen_terlambat}%</TableCell>
                        <TableCell className="text-right font-mono text-xs text-slate-600">{b.menit_terlambat}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {/* Rekap per Unit (Kabid SDM - Semua Unit) & Rekap per Pegawai */}
          {scope !== "self" && (
            <div className={`grid grid-cols-1 ${scope === "all" && !data?.unit_filter ? "lg:grid-cols-2" : ""} gap-6`}>
              {scope === "all" && !data?.unit_filter && (
                <div>
                  <p className="text-xs font-semibold text-slate-700 mb-2">Rekap per Unit</p>
                  {!data?.per_unit?.length ? (
                    <p className="text-slate-400 font-mono text-xs py-4">Belum ada data presensi pada periode ini.</p>
                  ) : (
                    <div className="overflow-x-auto border border-[#E4E4E7] rounded-sm">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-slate-50/80">
                            <TableHead className="w-8">#</TableHead>
                            <TableHead>Unit</TableHead>
                            <TableHead className="text-right">Hadir</TableHead>
                            <TableHead className="text-right">Terlambat</TableHead>
                            <TableHead className="text-right">% Telat</TableHead>
                            <TableHead className="text-right">Menit</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {data.per_unit.map((u, i) => (
                            <TableRow
                              key={u.unit}
                              className="cursor-pointer hover:bg-emerald-50/40"
                              onClick={() => setUnit(u.unit)}
                              title="Klik untuk filter unit ini"
                            >
                              <TableCell className="font-mono text-xs text-slate-400">{i + 1}</TableCell>
                              <TableCell className="font-medium text-xs">{u.unit}</TableCell>
                              <TableCell className="text-right font-mono text-xs">{u.hadir}</TableCell>
                              <TableCell className="text-right font-mono text-xs text-[#DC2626] font-semibold">{u.terlambat}</TableCell>
                              <TableCell className="text-right font-mono text-xs text-[#D97706]">{u.persen_terlambat}%</TableCell>
                              <TableCell className="text-right font-mono text-xs text-slate-500">{u.menit_terlambat}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </div>
              )}

              <div>
                <p className="text-xs font-semibold text-slate-700 mb-2">
                  Rekap per Pegawai ({data?.per_pegawai?.length || 0})
                </p>
                {!data?.per_pegawai?.length ? (
                  <p className="text-slate-400 font-mono text-xs py-4">Tidak ada data pegawai sesuai filter.</p>
                ) : (
                  <div className="overflow-x-auto max-h-[340px] border border-[#E4E4E7] rounded-sm">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-50/80">
                          <TableHead className="w-8">#</TableHead>
                          <TableHead>Nama</TableHead>
                          <TableHead>Unit</TableHead>
                          <TableHead className="text-right">Hadir</TableHead>
                          <TableHead className="text-right">Telat</TableHead>
                          <TableHead className="text-right">Menit</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.per_pegawai.map((e, i) => (
                          <TableRow key={e.pegawai_id}>
                            <TableCell className="font-mono text-xs text-slate-400">{i + 1}</TableCell>
                            <TableCell className="font-medium text-xs">
                              {e.nama}
                              <span className="block text-[10px] font-mono text-slate-400">{e.nip}</span>
                            </TableCell>
                            <TableCell className="text-xs text-slate-600">{e.unit}</TableCell>
                            <TableCell className="text-right font-mono text-xs">{e.hadir}</TableCell>
                            <TableCell className={`text-right font-mono text-xs ${e.terlambat > 0 ? "text-[#DC2626] font-semibold" : "text-slate-400"}`}>{e.terlambat}</TableCell>
                            <TableCell className="text-right font-mono text-xs text-slate-500">{e.menit_terlambat}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Detail Riwayat Presensi / Keterlambatan */}
          <div>
            <p className="text-xs font-semibold text-slate-700 mb-2">
              Detail Riwayat {onlyLate ? "Keterlambatan" : "Presensi"} ({data?.records?.length || 0})
            </p>
            {!data?.records?.length ? (
              <p className="text-slate-400 font-mono text-xs py-6 text-center border border-dashed border-[#E4E4E7] rounded-sm">
                {onlyLate ? "Tidak ada catatan keterlambatan pada periode/filter ini." : "Belum ada catatan presensi pada periode/filter ini."}
              </p>
            ) : (
              <div className="overflow-x-auto max-h-[380px] border border-[#E4E4E7] rounded-sm">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50/80">
                      <TableHead>Tanggal</TableHead>
                      {scope !== "self" && <TableHead>Pegawai</TableHead>}
                      {scope === "all" && <TableHead>Unit</TableHead>}
                      <TableHead>Masuk</TableHead>
                      <TableHead>Batas</TableHead>
                      <TableHead>Pulang</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.records.map((r) => (
                      <TableRow key={r.id || `${r.pegawai_id}-${r.tanggal}`}>
                        <TableCell className="font-mono text-xs">{r.tanggal}</TableCell>
                        {scope !== "self" && (
                          <TableCell className="text-xs font-medium">{r.nama}</TableCell>
                        )}
                        {scope === "all" && (
                          <TableCell className="text-xs text-slate-600">{r.unit}</TableCell>
                        )}
                        <TableCell className="font-mono text-xs">{r.jam_masuk || "—"}</TableCell>
                        <TableCell className="font-mono text-xs text-slate-500">{r.batas_masuk || "—"}</TableCell>
                        <TableCell className="font-mono text-xs">{r.jam_pulang || "—"}</TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={`rounded-sm text-[9px] font-mono uppercase ${r.terlambat ? "border-[#DC2626] text-[#DC2626] bg-red-50" : "border-[#16A34A] text-[#16A34A] bg-green-50"}`}
                          >
                            {r.tidak_presensi_masuk || (r.terlambat && !r.jam_masuk)
                              ? "Terlambat (Tidak Presensi Masuk)"
                              : r.terlambat
                                ? `Terlambat ${r.menit_terlambat} mnt`
                                : "Tepat Waktu"}
                          </Badge>
                          {(r.tidak_presensi_masuk || (r.terlambat && !r.jam_masuk)) && (
                            <span className="block text-[10px] text-[#B45309] mt-0.5">
                              Tidak presensi masuk
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
