import { useState } from "react";
import { ClipboardCheck, Eye, Download, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useApi, useData, errMsg } from "@/lib/api";
import { num, rp, tgl, today, bulan, downloadCSV } from "@/lib/format";
import { PageHeader, Panel, Field, NInput, NSelect, DeleteButton, EmptyRow, TableWrap, SaveButton, StatusPill } from "@/components/admin/common";
import { useMe } from "@/components/admin/AdminLayout";
import { cn } from "@/lib/utils";

const REASONS = ["", "Susut", "Rusak", "Salah hitung", "Kadaluarsa", "Lainnya"];
const diffCls = (d) => (d < 0 ? "text-red-700" : d > 0 ? "text-emerald-700" : "text-slate-500");

function OpnameForm({ onSaved }) {
  const api = useApi();
  const [date, setDate] = useState(today());
  const [lines, setLines] = useState(null);
  const [adjust, setAdjust] = useState(true);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const load = async () => {
    try {
      const r = await api.get("/opname/prepare", { params: { on: date } });
      setLines(r.data.map((l) => ({ ...l, physical: "", reason: "" })));
    } catch (e) { toast.error(errMsg(e)); }
  };
  const setLine = (i, k, v) => setLines(lines.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  const save = async () => {
    const filled = lines.filter((l) => l.physical !== "");
    if (!filled.length) return toast.error("Isi minimal satu stok fisik");
    setSaving(true);
    try {
      await api.post("/opname", { date, adjust, note, lines: filled.map((l) => ({ item_id: l.item_id, physical: Number(l.physical), reason: l.reason })) });
      toast.success(adjust ? "Stock opname tersimpan & stok sistem disesuaikan" : "Stock opname tersimpan");
      setLines(null);
      onSaved();
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };
  return (
    <Panel className="p-5 mb-6" data-testid="opname-form">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Tanggal opname (akhir bulan)"><NInput type="date" value={date} onChange={(e) => { setDate(e.target.value); setLines(null); }} data-testid="opname-date" /></Field>
        <Button variant="outline" onClick={load} data-testid="opname-load"><ClipboardCheck className="h-4 w-4 mr-1" />Mulai stock opname</Button>
      </div>
      {lines && (
        <>
          <div className="overflow-auto mt-4 border border-slate-200 rounded-md">
            <table className="tbl" data-testid="opname-table">
              <thead><tr><th>Kode</th><th>Nama barang</th><th className="num">Stok sistem</th><th className="num">Stok fisik</th><th className="num">Selisih</th><th>Alasan selisih</th></tr></thead>
              <tbody>
                {lines.map((l, i) => {
                  const d = l.physical === "" ? null : Math.round((Number(l.physical) - l.system) * 100) / 100;
                  return (
                    <tr key={l.item_id} data-testid="opname-line">
                      <td className="whitespace-nowrap font-medium">{l.code}</td><td>{l.name} <span className="text-slate-500">({l.unit})</span></td>
                      <td className="num">{num(l.system)}</td>
                      <td className="num"><NInput type="number" step="0.01" min="0" className="w-28 text-right ml-auto" value={l.physical} onChange={(e) => setLine(i, "physical", e.target.value)} data-testid={`opname-physical-${i}`} /></td>
                      <td className={cn("num font-medium", d !== null && diffCls(d))} data-testid={`opname-diff-${i}`}>{d === null ? "-" : `${d > 0 ? "+" : ""}${num(d)}`}</td>
                      <td>
                        <NSelect className="w-36" value={l.reason} onChange={(e) => setLine(i, "reason", e.target.value)} disabled={!d} data-testid={`opname-reason-${i}`}>
                          {REASONS.map((r) => <option key={r} value={r}>{r || "Pilih..."}</option>)}
                        </NSelect>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3 mt-4">
            <div className="flex flex-col gap-2">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="h-4 w-4 accent-emerald-700" checked={adjust} onChange={(e) => setAdjust(e.target.checked)} data-testid="opname-adjust" />
                Sesuaikan stok sistem ke hasil opname
              </label>
              <NInput className="sm:w-96" placeholder="Catatan opname (opsional)" value={note} onChange={(e) => setNote(e.target.value)} data-testid="opname-note" />
            </div>
            <SaveButton saving={saving} onClick={save} data-testid="opname-save">Simpan stock opname</SaveButton>
          </div>
        </>
      )}
    </Panel>
  );
}

function Detail({ op, onClose }) {
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" data-testid="opname-detail">
        <DialogHeader><DialogTitle>Stock opname {tgl(op.date)}</DialogTitle></DialogHeader>
        <table className="tbl">
          <thead><tr><th>Kode</th><th>Nama</th><th className="num">Sistem</th><th className="num">Fisik</th><th className="num">Selisih</th><th>Alasan</th></tr></thead>
          <tbody>{op.lines.map((l) => (
            <tr key={l.item_id}><td>{l.code}</td><td>{l.name}</td><td className="num">{num(l.system)}</td><td className="num">{num(l.physical)}</td>
              <td className={cn("num font-medium", diffCls(l.diff))}>{num(l.diff)}</td><td>{l.reason || "-"}</td></tr>
          ))}</tbody>
        </table>
      </DialogContent>
    </Dialog>
  );
}

function VarianceTracker({ data }) {
  const [selectedPeriod, setSelectedPeriod] = useState("");
  if (!data || !data.monthly?.length) {
    return (
      <Panel className="p-5 mb-6" data-testid="opname-variance-empty">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <AlertTriangle className="h-4 w-4 text-amber-600" /> Catatan Selisih (Loss) Bulanan
        </div>
        <p className="text-xs text-slate-500 mt-1">
          Belum ada data selisih stock opname. Setiap hasil opname akan otomatis dicatat di sini sebagai tracking gap pencatatan vs stok fisik dari bulan ke bulan.
        </p>
      </Panel>
    );
  }
  const chartData = data.monthly.map((m) => ({
    period: bulan(m.period),
    Loss: m.shortage_value,
    Lebih: m.overage_value,
  }));
  const detailRows = (data.rows || []).filter((r) => !selectedPeriod || r.period === selectedPeriod);
  const exportCsv = () =>
    downloadCSV(
      `selisih_opname_bulanan${selectedPeriod ? `_${selectedPeriod}` : ""}.csv`,
      ["Tanggal", "Periode", "Kode", "Nama", "Satuan", "Stok Sistem", "Stok Fisik", "Selisih Qty", "Harga Satuan", "Nilai Selisih (Rp)", "Alasan"],
      detailRows.map((r) => [r.date, r.period, r.code, r.name, r.unit, r.system, r.physical, r.diff, r.unit_cost, r.diff_value, r.reason])
    );
  return (
    <div className="mb-6 space-y-4" data-testid="opname-variance-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Catatan Selisih (Loss) Opname per Bulan</h2>
          <p className="text-xs text-slate-500">Gap antara pencatatan sistem dan stok fisik aktual. Data stok opname manual dipakai langsung di Laporan Laba &amp; Rugi.</p>
        </div>
        <Button variant="outline" size="sm" onClick={exportCsv} data-testid="opname-variance-export">
          <Download className="h-3.5 w-3.5 mr-1" /> Export CSV
        </Button>
      </div>
      <div className="grid sm:grid-cols-3 gap-3">
        <Panel className="p-4">
          <div className="text-xs text-slate-500">Total Selisih Kurang (Loss)</div>
          <div className="text-lg font-bold text-red-700 tnum mt-0.5">{rp(data.totals.shortage_value)}</div>
          <div className="text-[11px] text-slate-500">{data.totals.items_with_diff} baris berselisih dari {data.totals.opname_count} opname</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-slate-500">Total Selisih Lebih</div>
          <div className="text-lg font-bold text-emerald-700 tnum mt-0.5">{rp(data.totals.overage_value)}</div>
          <div className="text-[11px] text-slate-500">Fisik lebih besar dari catatan</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-slate-500">Selisih Bersih (Net Gap)</div>
          <div className={cn("text-lg font-bold tnum mt-0.5", diffCls(data.totals.net_diff_value))}>
            {data.totals.net_diff_value > 0 ? "+" : ""}{rp(data.totals.net_diff_value)}
          </div>
          <div className="text-[11px] text-slate-500">Minus berarti net loss tercatat</div>
        </Panel>
      </div>
      <div className="grid lg:grid-cols-12 gap-4">
        <Panel className="p-4 lg:col-span-5">
          <div className="text-xs font-semibold text-slate-700 mb-3">Grafik Selisih Bulanan (Rp)</div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${Math.round(v / 1000)}rb`} />
                <Tooltip formatter={(v) => rp(v)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Loss" name="Kurang (Loss)" fill="#b91c1c" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Lebih" name="Lebih" fill="#047857" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <TableWrap className="lg:col-span-7">
          <table className="tbl" data-testid="opname-variance-monthly">
            <thead>
              <tr>
                <th>Periode</th>
                <th className="num">Opname</th>
                <th className="num">Brg selisih</th>
                <th className="num">Kurang (Loss)</th>
                <th className="num">Lebih</th>
                <th className="num">Net Gap</th>
              </tr>
            </thead>
            <tbody>
              {[...data.monthly].reverse().map((m) => (
                <tr
                  key={m.period}
                  onClick={() => setSelectedPeriod(selectedPeriod === m.period ? "" : m.period)}
                  className={cn("cursor-pointer", selectedPeriod === m.period && "bg-emerald-50")}
                >
                  <td className="font-medium whitespace-nowrap">{bulan(m.period)}</td>
                  <td className="num">{m.opname_count}</td>
                  <td className="num">{m.items_with_diff}</td>
                  <td className="num text-red-700">{m.shortage_value ? `-${rp(m.shortage_value)}` : "-"}</td>
                  <td className="num text-emerald-700">{m.overage_value ? `+${rp(m.overage_value)}` : "-"}</td>
                  <td className={cn("num font-semibold", diffCls(m.net_diff_value))}>
                    {m.net_diff_value > 0 ? "+" : ""}{rp(m.net_diff_value)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </div>
      {selectedPeriod && detailRows.length > 0 && (
        <TableWrap>
          <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">Detail selisih periode {bulan(selectedPeriod)} ({detailRows.length} baris)</span>
            <button type="button" onClick={() => setSelectedPeriod("")} className="text-emerald-700 hover:underline">Tutup filter</button>
          </div>
          <table className="tbl text-xs">
            <thead>
              <tr><th>Tanggal</th><th>Barang</th><th className="num">Sistem</th><th className="num">Fisik</th><th className="num">Selisih Qty</th><th className="num">Harga satuan</th><th className="num">Nilai selisih</th><th>Alasan</th></tr>
            </thead>
            <tbody>
              {detailRows.map((r, i) => (
                <tr key={`${r.opname_id}-${r.item_id}-${i}`}>
                  <td className="whitespace-nowrap">{tgl(r.date)}</td>
                  <td>{r.code} — {r.name}</td>
                  <td className="num">{num(r.system)} {r.unit}</td>
                  <td className="num">{num(r.physical)} {r.unit}</td>
                  <td className={cn("num font-medium", diffCls(r.diff))}>{r.diff > 0 ? "+" : ""}{num(r.diff)} {r.unit}</td>
                  <td className="num">{r.unit_cost ? rp(r.unit_cost) : "-"}</td>
                  <td className={cn("num font-semibold", diffCls(r.diff_value))}>{r.diff_value > 0 ? "+" : ""}{rp(r.diff_value)}</td>
                  <td>{r.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
    </div>
  );
}

export default function Opname() {
  const api = useApi();
  const me = useMe();
  const canEdit = me.perms.includes("logistics");
  const { data, reload } = useData("/opname");
  const { data: variance, reload: reloadVariance } = useData("/opname/variance");
  const [view, setView] = useState(null);
  const refreshAll = () => { reload(); reloadVariance(); };
  const del = async (id) => { try { await api.delete(`/opname/${id}`); toast.success("Opname dihapus, penyesuaian stok dibatalkan"); refreshAll(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <div data-testid="opname-page">
      <PageHeader title="Stock Opname Bulanan" desc="Bandingkan stok sistem (teoritis) dengan stok fisik aktual di gudang dapur." />
      {canEdit && <OpnameForm onSaved={refreshAll} />}
      <VarianceTracker data={variance} />
      <TableWrap>
        <table className="tbl" data-testid="opname-history">
          <thead><tr><th>Tanggal</th><th>Periode</th><th className="num">Barang dihitung</th><th className="num">Barang selisih</th><th>Penyesuaian</th><th>Catatan</th><th></th></tr></thead>
          <tbody>
            {(data || []).map((o) => (
              <tr key={o.id} data-testid="opname-row">
                <td className="whitespace-nowrap">{tgl(o.date)}</td><td>{bulan(o.period)}</td><td className="num">{o.lines.length}</td>
                <td className="num">{o.lines.filter((l) => l.diff).length}</td>
                <td><StatusPill status={o.adjusted ? "Tervalidasi" : "Menunggu"} label={o.adjusted ? "Stok disesuaikan" : "Hanya dicatat"} /></td>
                <td className="text-slate-600">{o.note || "-"}</td>
                <td className="whitespace-nowrap">
                  <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Lihat" onClick={() => setView(o)} data-testid="opname-view"><Eye className="h-4 w-4" /></Button>
                  {canEdit && <DeleteButton onConfirm={() => del(o.id)} testid="opname-delete" desc="Penyesuaian stok dari opname ini juga akan dibatalkan." />}
                </td>
              </tr>
            ))}
            {!(data || []).length && <EmptyRow colSpan={7} text="Belum ada stock opname." />}
          </tbody>
        </table>
      </TableWrap>
      {view && <Detail op={view} onClose={() => setView(null)} />}
    </div>
  );
}
