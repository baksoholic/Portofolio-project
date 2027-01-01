import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  FloppyDisk,
  ArrowsClockwise,
  MagnifyingGlass,
  WarningCircle,
  CheckCircle,
  ArrowsOutSimple,
  ArrowsInSimple,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import EmployeeTemplateDialog from "@/components/EmployeeTemplateDialog";

const rupiah = (n) => new Intl.NumberFormat("id-ID").format(Math.round(Number(n) || 0));

const NUM_COLS = [
  "gaji_pokok",
  "tunjangan_jabatan",
  "tunjangan_kesehatan",
  "tunjangan_keluarga",
  "tkj",
  "tky",
  "transport_harian",
  "jam_mengajar",
  "tarif_jam",
];

export default function TemplateGajiBatchGrid({ onSaved }) {
  const { user } = useAuth();
  const isViewer = user?.role === "viewer";

  const [rows, setRows] = useState([]);
  const [units, setUnits] = useState([]);
  const [potCols, setPotCols] = useState([]);
  const [emptyCount, setEmptyCount] = useState(0);
  const [unitFilter, setUnitFilter] = useState("all");
  const [statusKepFilter, setStatusKepFilter] = useState("all");
  const [emptyFilter, setEmptyFilter] = useState("all"); // all | empty | filled
  const [search, setSearch] = useState("");
  const [dirtyIds, setDirtyIds] = useState(() => new Set());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const tableRef = useRef(null);

  const loadGrid = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/employees/templates/grid");
      setRows(Array.isArray(data.rows) ? data.rows : []);
      setUnits(Array.isArray(data.units) ? data.units : []);
      setPotCols(Array.isArray(data.potongan_columns) ? data.potongan_columns : []);
      setEmptyCount(Number(data.empty_count || 0));
      setDirtyIds(new Set());
    } catch (e) {
      toast.error(e.response?.data?.detail || "Gagal memuat grid template gaji");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGrid();
  }, [loadGrid]);

  useEffect(() => {
    if (!isExpanded) return;
    const onKey = (e) => {
      if (e.key === "Escape") setIsExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isExpanded]);

  const statusKepOptions = useMemo(() => {
    return Array.from(new Set(rows.map(r => r.status_kepegawaian).filter(Boolean))).sort();
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(r => {
      if (unitFilter !== "all" && r.unit !== unitFilter) return false;
      if (statusKepFilter !== "all" && r.status_kepegawaian !== statusKepFilter) return false;
      if (emptyFilter === "empty" && !r.is_template_empty) return false;
      if (emptyFilter === "filled" && r.is_template_empty) return false;
      if (q && !r.nama.toLowerCase().includes(q) && !r.nip.toLowerCase().includes(q) && !r.unit.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [rows, unitFilter, statusKepFilter, emptyFilter, search]);

  useEffect(() => {
    setPage(1);
  }, [unitFilter, statusKepFilter, emptyFilter, search, pageSize]);

  const totalPages = pageSize === "all" ? 1 : Math.max(1, Math.ceil(filteredRows.length / Number(pageSize)));
  const safePage = Math.min(page, totalPages);
  const startIdx = pageSize === "all" ? 0 : (safePage - 1) * Number(pageSize);
  const pagedRows = useMemo(() => {
    if (pageSize === "all") return filteredRows;
    return filteredRows.slice(startIdx, startIdx + Number(pageSize));
  }, [filteredRows, pageSize, startIdx]);

  const updateCell = useCallback((empId, field, rawVal) => {
    const num = Math.max(0, parseFloat(rawVal) || 0);
    setRows(prev =>
      prev.map(r => {
        if (r.pegawai_id !== empId) return r;
        const next = { ...r, [field]: num };
        if ((next.is_tatap_muka || next.is_freelance) && !next.has_multi_unit) {
          next.gaji_pokok = Math.round((Number(next.jam_mengajar) || 0) * (Number(next.tarif_jam) || 0));
        }
        const tetap =
          (Number(next.tunjangan_jabatan) || 0) +
          (Number(next.tunjangan_kesehatan) || 0) +
          (Number(next.tunjangan_keluarga) || 0) +
          (Number(next.tkj) || 0) +
          (Number(next.tky) || 0);
        next.tunjangan_tetap = tetap;
        next.estimasi_pokok_tetap = Math.round((Number(next.gaji_pokok) || 0) + tetap);
        return next;
      })
    );
    setDirtyIds(prev => {
      const n = new Set(prev);
      n.add(empId);
      return n;
    });
  }, []);

  const updatePotonganCell = useCallback((empId, colName, rawVal) => {
    const num = Math.max(0, parseFloat(rawVal) || 0);
    setRows(prev =>
      prev.map(r => {
        if (r.pegawai_id !== empId) return r;
        const nextMap = { ...(r.potongan_map || {}), [colName]: num };
        const totPot = Object.values(nextMap).reduce((s, v) => s + (Number(v) || 0), 0);
        return { ...r, potongan_map: nextMap, total_potongan: Math.round(totPot) };
      })
    );
    setDirtyIds(prev => {
      const n = new Set(prev);
      n.add(empId);
      return n;
    });
  }, []);

  const handleCellKeyDown = useCallback((e, rIdx, colKey) => {
    if (e.key === "Enter" || e.key === "ArrowDown") {
      e.preventDefault();
      const next = tableRef.current?.querySelector(`input[data-tpl-cell="${rIdx + 1}:${colKey}"]`);
      next?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const prev = tableRef.current?.querySelector(`input[data-tpl-cell="${rIdx - 1}:${colKey}"]`);
      prev?.focus();
    }
  }, []);

  const preventWheelChange = (e) => e.currentTarget.blur();

  const saveDirty = async () => {
    const targetRows = rows.filter(r => dirtyIds.has(r.pegawai_id));
    if (targetRows.length === 0) {
      return toast.info("Belum ada perubahan template untuk disimpan");
    }
    setSaving(true);
    try {
      const { data } = await api.post("/employees/templates/bulk-save", {
        rows: targetRows.map(r => ({
          pegawai_id: r.pegawai_id,
          gaji_pokok: r.gaji_pokok,
          tunjangan_jabatan: r.tunjangan_jabatan,
          tunjangan_kesehatan: r.tunjangan_kesehatan,
          tunjangan_keluarga: r.tunjangan_keluarga,
          tkj: r.tkj,
          tky: r.tky,
          transport_harian: r.transport_harian,
          jam_mengajar: r.jam_mengajar,
          tarif_jam: r.tarif_jam,
          potongan_map: r.potongan_map || {},
        })),
      });
      toast.success(
        `${data.updated} template disimpan` +
          (data.synced_drafts > 0 ? ` · ${data.synced_drafts} slip draft ikut diperbarui` : "")
      );
      await loadGrid();
      onSaved?.();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Gagal menyimpan template massal");
    } finally {
      setSaving(false);
    }
  };

  const cellInputCls =
    "no-spinner w-full h-8 px-2 text-right font-mono text-xs bg-transparent border-0 rounded-none focus:outline-none focus:bg-amber-50 focus:ring-1 focus:ring-inset focus:ring-[#047857] disabled:text-slate-400 disabled:bg-slate-50/70";

  return (
    <div
      className={
        isExpanded
          ? "fixed inset-0 z-50 bg-[#F4F4F5] p-3 sm:p-4 flex flex-col gap-3 overflow-hidden"
          : "space-y-4"
      }
    >
      {/* Alert / Banner Deteksi Template Kosong */}
      {emptyCount > 0 ? (
        <div className="rounded-sm border border-amber-300 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-amber-950">
            <WarningCircle size={18} weight="bold" className="text-amber-600 shrink-0" />
            <span>
              Terdeteksi <strong>{emptyCount} pegawai</strong> dengan template gaji masih kosong (Rp 0 / jam mengajar PTTY belum diisi).
            </span>
          </div>
          <Button
            size="sm"
            variant={emptyFilter === "empty" ? "default" : "outline"}
            onClick={() => setEmptyFilter(emptyFilter === "empty" ? "all" : "empty")}
            data-testid="filter-empty-templates-btn"
            className={`h-8 text-xs rounded-sm ${emptyFilter === "empty" ? "bg-amber-600 hover:bg-amber-700 text-white" : "border-amber-400 text-amber-900 hover:bg-amber-100"}`}
          >
            {emptyFilter === "empty" ? "Tampilkan Semua Pegawai" : `Tampilkan Kosong Saja (${emptyCount})`}
          </Button>
        </div>
      ) : !loading && (
        <div className="rounded-sm border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 flex items-center gap-2 text-xs text-emerald-900">
          <CheckCircle size={16} weight="bold" className="text-emerald-600 shrink-0" />
          <span>Seluruh pegawai aktif ({rows.length}) sudah memiliki template gaji terisi.</span>
        </div>
      )}

      {/* Toolbar */}
      <Card className="p-4 rounded-sm border-[#E4E4E7] shadow-none bg-white shrink-0">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-2.5">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block mb-1">Unit Kerja</span>
              <Select value={unitFilter} onValueChange={setUnitFilter}>
                <SelectTrigger className="w-40 h-9 rounded-sm text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Unit</SelectItem>
                  {units.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block mb-1">Status Kepegawaian</span>
              <Select value={statusKepFilter} onValueChange={setStatusKepFilter}>
                <SelectTrigger className="w-36 h-9 rounded-sm text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Status</SelectItem>
                  {statusKepOptions.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block mb-1">Kelengkapan</span>
              <Select value={emptyFilter} onValueChange={setEmptyFilter}>
                <SelectTrigger className="w-40 h-9 rounded-sm text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua ({rows.length})</SelectItem>
                  <SelectItem value="empty">Kosong Saja ({emptyCount})</SelectItem>
                  <SelectItem value="filled">Sudah Terisi ({Math.max(0, rows.length - emptyCount)})</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block mb-1">Cari Pegawai</span>
              <div className="relative">
                <MagnifyingGlass size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
                <Input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Nama / NIP..."
                  className="pl-8 h-9 w-48 rounded-sm text-xs"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setIsExpanded(v => !v)}
              className="rounded-sm h-9 text-xs"
              title={isExpanded ? "Perkecil tampilan (Esc)" : "Perbesar tampilan layar penuh"}
            >
              {isExpanded ? <ArrowsInSimple size={14} className="mr-1.5" /> : <ArrowsOutSimple size={14} className="mr-1.5" />}
              {isExpanded ? "Perkecil" : "Layar Penuh"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={loadGrid}
              disabled={loading || saving}
              className="rounded-sm h-9 text-xs"
            >
              <ArrowsClockwise size={14} weight="bold" className="mr-1.5" /> Muat Ulang
            </Button>
            {!isViewer && (
              <Button
                type="button"
                size="sm"
                onClick={saveDirty}
                disabled={loading || saving || dirtyIds.size === 0}
                data-testid="tpl-grid-save-btn"
                className="rounded-sm h-9 text-xs bg-[#047857] hover:bg-[#065F46] text-white"
              >
                <FloppyDisk size={14} weight="bold" className="mr-1.5" />
                {saving ? "Menyimpan..." : `Simpan Perubahan (${dirtyIds.size})`}
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Grid Table */}
      <Card className={`rounded-sm border-[#E4E4E7] shadow-none bg-white overflow-hidden ${isExpanded ? "flex-1 flex flex-col min-h-0" : ""}`}>
        <div ref={tableRef} className={`overflow-auto ${isExpanded ? "flex-1" : "max-h-[65vh]"}`}>
          {loading ? (
            <div className="p-10 text-center font-mono text-xs text-slate-400">Memuat template gaji...</div>
          ) : filteredRows.length === 0 ? (
            <div className="p-10 text-center font-mono text-xs text-slate-400">Tidak ada pegawai sesuai filter.</div>
          ) : (
            <table className="w-full border-collapse text-xs">
              <thead className="sticky top-0 z-20 bg-slate-100 border-b border-slate-300">
                <tr className="text-[10px] font-mono uppercase tracking-wider text-slate-600">
                  <th scope="col" className="sticky left-0 z-30 bg-slate-100 px-3 py-2.5 text-left border-r border-slate-300 min-w-[210px]">Pegawai</th>
                  <th scope="col" className="px-2 py-2.5 text-center border-r border-slate-300 whitespace-nowrap">Template</th>
                  <th scope="col" className="px-2 py-2.5 text-right border-r border-slate-200 min-w-[110px]">Gaji / Tunj. Pokok</th>
                  <th scope="col" className="px-2 py-2.5 text-right border-r border-slate-200 min-w-[100px]">Tunj. Jabatan</th>
                  <th scope="col" className="px-2 py-2.5 text-right border-r border-slate-200 min-w-[100px]">Tunj. Kesehatan</th>
                  <th scope="col" className="px-2 py-2.5 text-right border-r border-slate-200 min-w-[100px]">Tunj. Keluarga</th>
                  <th scope="col" className="px-2 py-2.5 text-right border-r border-slate-200 min-w-[90px]">TKJ</th>
                  <th scope="col" className="px-2 py-2.5 text-right border-r border-slate-300 min-w-[90px]">TKY</th>
                  <th scope="col" className="px-2 py-2.5 text-right border-r border-slate-200 min-w-[100px]">Transport/Hr</th>
                  <th scope="col" className="px-2 py-2.5 text-right border-r border-slate-200 min-w-[85px]">Jam (PTTY)</th>
                  <th scope="col" className="px-2 py-2.5 text-right border-r border-slate-300 min-w-[100px]">Tarif/Jam</th>
                  {potCols.map((c) => (
                    <th scope="col" key={`ph-${c}`} className="px-2 py-2.5 text-right border-r border-slate-200 min-w-[105px] text-[#DC2626]">
                      {c}
                    </th>
                  ))}
                  <th scope="col" className="px-3 py-2.5 text-right border-r border-slate-300 min-w-[120px]">Estimasi Pokok+Tetap</th>
                  <th scope="col" className="px-3 py-2.5 text-right border-r border-slate-300 min-w-[110px] text-[#DC2626]">Total Potongan</th>
                  {!isViewer && <th scope="col" className="px-2 py-2.5 text-center min-w-[110px]">Detail</th>}
                </tr>
              </thead>
              <tbody>
                {pagedRows.map((r, rIdx) => {
                  const isDirty = dirtyIds.has(r.pegawai_id);
                  const rowBg = isDirty
                    ? "bg-amber-50/60"
                    : r.is_template_empty
                    ? "bg-rose-50/40 hover:bg-rose-50/70"
                    : "bg-white hover:bg-slate-50/70";
                  return (
                    <tr key={r.pegawai_id} className={`border-b border-slate-200 ${rowBg}`} data-testid={`tpl-row-${r.pegawai_id}`}>
                      <td className={`sticky left-0 z-10 px-3 py-1.5 border-r border-slate-300 ${isDirty ? "bg-amber-50 border-l-4 border-l-amber-500" : r.is_template_empty ? "bg-rose-50/80 border-l-4 border-l-rose-400" : "bg-white"}`}>
                        <div className="font-medium text-slate-900 leading-tight flex items-center gap-1.5">
                          <span className="truncate max-w-[170px]" title={r.nama}>{r.nama}</span>
                          {isDirty && <span className="text-[9px] font-mono px-1 rounded-sm bg-amber-200 text-amber-900">Edit</span>}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 truncate max-w-[195px]">
                          {r.unit || "Tanpa Unit"} · {r.status_kepegawaian || "-"}
                        </div>
                      </td>

                      <td className="px-2 py-1 text-center border-r border-slate-300 whitespace-nowrap">
                        {r.is_template_empty ? (
                          <Badge variant="outline" className="rounded-sm text-[9px] font-mono border-rose-300 text-rose-700 bg-rose-50">
                            Kosong
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="rounded-sm text-[9px] font-mono border-emerald-300 text-emerald-700 bg-emerald-50">
                            Terisi
                          </Badge>
                        )}
                      </td>

                      {NUM_COLS.map((colKey) => {
                        const disabled =
                          isViewer ||
                          (colKey === "gaji_pokok" && (r.is_tatap_muka || r.is_freelance)) ||
                          (["jam_mengajar", "tarif_jam"].includes(colKey) && r.has_multi_unit);
                        return (
                          <td
                            key={colKey}
                            className={`p-0 ${["tky", "tarif_jam"].includes(colKey) ? "border-r border-slate-300" : "border-r border-slate-200"}`}
                          >
                            <input
                              type="number"
                              disabled={disabled}
                              value={r[colKey] || 0}
                              onFocus={e => e.target.select()}
                              onWheel={preventWheelChange}
                              onChange={e => updateCell(r.pegawai_id, colKey, e.target.value)}
                              onKeyDown={e => handleCellKeyDown(e, rIdx, colKey)}
                              data-tpl-cell={`${rIdx}:${colKey}`}
                              title={r.has_multi_unit && ["jam_mengajar", "tarif_jam"].includes(colKey) ? "Multi-unit — edit via tombol Template Gaji" : ""}
                              className={cellInputCls}
                            />
                          </td>
                        );
                      })}

                      {potCols.map((c, cIdx) => (
                        <td key={`pc-${r.pegawai_id}-${c}`} className="p-0 border-r border-slate-200">
                          <input
                            type="number"
                            disabled={isViewer}
                            value={r.potongan_map?.[c] || 0}
                            onFocus={e => e.target.select()}
                            onWheel={preventWheelChange}
                            onChange={e => updatePotonganCell(r.pegawai_id, c, e.target.value)}
                            onKeyDown={e => handleCellKeyDown(e, rIdx, `pot_${cIdx}`)}
                            data-tpl-cell={`${rIdx}:pot_${cIdx}`}
                            className={`${cellInputCls} text-[#DC2626]`}
                          />
                        </td>
                      ))}

                      <td className="px-3 py-1.5 text-right font-mono font-semibold text-slate-900 border-r border-slate-300 whitespace-nowrap">
                        Rp {rupiah(r.estimasi_pokok_tetap)}
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono font-semibold text-[#DC2626] border-r border-slate-300 whitespace-nowrap">
                        Rp {rupiah(r.total_potongan || 0)}
                      </td>

                      {!isViewer && (
                        <td className="px-2 py-1 text-center">
                          <EmployeeTemplateDialog
                            empId={r.pegawai_id}
                            empName={r.nama}
                            status={r.status_kepegawaian}
                            onDone={() => {
                              loadGrid();
                              onSaved?.();
                            }}
                          />
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        {!loading && filteredRows.length > 0 && (
          <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 shrink-0">
            <div className="font-mono text-[11px]">
              Menampilkan <strong>{startIdx + 1}–{Math.min(startIdx + pagedRows.length, filteredRows.length)}</strong> dari <strong>{filteredRows.length}</strong> pegawai
              {dirtyIds.size > 0 && (
                <span className="ml-2 text-amber-700 font-semibold">· {dirtyIds.size} perubahan belum disimpan (terjaga lintas halaman)</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="tpl-grid-page-size" className="text-[11px] font-mono text-slate-500">Baris:</label>
              <Select value={String(pageSize)} onValueChange={(v) => setPageSize(v === "all" ? "all" : Number(v))}>
                <SelectTrigger id="tpl-grid-page-size" className="w-[82px] h-7 rounded-sm text-xs bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="25">25</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                  <SelectItem value="100">100</SelectItem>
                  <SelectItem value="all">Semua</SelectItem>
                </SelectContent>
              </Select>
              {pageSize !== "all" && totalPages > 1 && (
                <div className="flex items-center gap-1 ml-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="h-7 px-2 rounded-sm text-xs"
                  >
                    ‹ Prev
                  </Button>
                  <span className="px-2 font-mono text-[11px]">
                    Hal {safePage}/{totalPages}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="h-7 px-2 rounded-sm text-xs"
                  >
                    Next ›
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
