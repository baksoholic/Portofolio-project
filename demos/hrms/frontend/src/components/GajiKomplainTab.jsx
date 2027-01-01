import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { CheckCircle, WarningCircle, ArrowRight } from "@phosphor-icons/react";
import { toast } from "sonner";

const BULAN = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];

export default function GajiKomplainTab({ canResolve = false, onChanged }) {
  const [items, setItems] = useState([]);
  const [statusFilter, setStatusFilter] = useState("open");
  const [loading, setLoading] = useState(true);
  const [resolvingItem, setResolvingItem] = useState(null);
  const [tanggapan, setTanggapan] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/gaji-komplain", { params: { status: statusFilter } });
      setItems(data || []);
    } catch {
      toast.error("Gagal memuat daftar komplain gaji");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const submitResolve = async (e) => {
    e.preventDefault();
    if (!resolvingItem) return;
    setSaving(true);
    try {
      await api.post(`/gaji-komplain/${resolvingItem.id}/resolve`, {
        tanggapan: tanggapan.trim() || "Komplain gaji telah ditindaklanjuti dan diselesaikan.",
      });
      toast.success("Komplain gaji ditandai selesai");
      setResolvingItem(null);
      setTanggapan("");
      await load();
      onChanged?.();
      window.dispatchEvent(new Event("gaji-komplain-changed"));
    } catch (err) {
      toast.error(err.response?.data?.detail || "Gagal menyelesaikan komplain");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="rounded-sm border border-[#E4E4E7] shadow-none bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h3 className="font-display text-lg font-bold flex items-center gap-2">
            <WarningCircle size={20} weight="duotone" className="text-[#D97706]" />
            Daftar Komplain Slip Gaji Pegawai
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Keluhan ketidaksesuaian slip gaji yang diajukan pegawai. Tandai selesai setelah ditindaklanjuti.
          </p>
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-44 rounded-sm h-9 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="open">Menunggu Tanggapan</SelectItem>
            <SelectItem value="resolved">Sudah Selesai</SelectItem>
            <SelectItem value="all">Semua Status</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <p className="text-xs font-mono text-slate-400 py-8 text-center">Memuat komplain...</p>
      ) : items.length === 0 ? (
        <p className="text-xs font-mono text-slate-400 py-8 text-center">
          Tidak ada komplain gaji pada filter ini.
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((k) => {
            const isResolved = k.status === "resolved";
            const periodLabel = k.bulan ? `${BULAN[(k.bulan || 1) - 1]} ${k.tahun || ""}` : "-";
            return (
              <div
                key={k.id}
                data-testid={`komplain-row-${k.id}`}
                className={`p-4 rounded-sm border ${isResolved ? "border-slate-200 bg-slate-50/40" : "border-amber-200 bg-amber-50/30"}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900">{k.pegawai_nama || "-"}</span>
                      {k.pegawai_nip && <span className="text-xs font-mono text-slate-500">{k.pegawai_nip}</span>}
                      {k.pegawai_unit && (
                        <Badge variant="outline" className="rounded-sm text-[10px] font-mono">
                          {k.pegawai_unit}
                        </Badge>
                      )}
                      <Badge
                        variant="outline"
                        className={`rounded-sm text-[10px] font-mono uppercase ${
                          isResolved
                            ? "border-[#16A34A] text-[#16A34A] bg-green-50"
                            : "border-[#D97706] text-[#D97706] bg-amber-50"
                        }`}
                      >
                        {isResolved ? "Selesai" : "Menunggu Kabid SDM"}
                      </Badge>
                    </div>
                    <p className="text-xs font-mono text-slate-500">
                      Periode: {periodLabel} · Kategori: {k.kategori}
                    </p>
                    <p className="text-sm text-slate-800 bg-white border border-slate-200 rounded-sm p-2.5 mt-1.5">
                      {k.pesan}
                    </p>
                    {isResolved && (
                      <div className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-sm p-2.5 mt-1.5">
                        <span className="font-semibold">Tanggapan ({k.resolved_by_name || "Kabid SDM"}):</span>{" "}
                        {k.tanggapan}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button asChild size="sm" variant="outline" className="rounded-sm h-8 text-xs">
                      <Link to={`/gaji/${k.gaji_id}`}>
                        Lihat Slip <ArrowRight size={12} weight="bold" className="ml-1" />
                      </Link>
                    </Button>
                    {canResolve && !isResolved && (
                      <Button
                        size="sm"
                        data-testid={`resolve-komplain-${k.id}`}
                        onClick={() => {
                          setResolvingItem(k);
                          setTanggapan("");
                        }}
                        className="rounded-sm h-8 text-xs bg-[#047857] hover:bg-[#065F46] text-white"
                      >
                        <CheckCircle size={13} weight="bold" className="mr-1.5" /> Tanggapi &amp; Selesai
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={!!resolvingItem} onOpenChange={(o) => !o && setResolvingItem(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Selesaikan Komplain Gaji</DialogTitle>
          </DialogHeader>
          <form onSubmit={submitResolve} className="space-y-3 py-1">
            {resolvingItem && (
              <div className="text-xs bg-slate-50 border border-slate-200 rounded-sm p-3 space-y-1">
                <p className="font-semibold text-slate-800">{resolvingItem.pegawai_nama}</p>
                <p className="text-slate-600">{resolvingItem.pesan}</p>
              </div>
            )}
            <div>
              <label htmlFor="komplain-tanggapan" className="text-xs font-medium text-slate-700 block mb-1">
                Catatan / Tanggapan Penyelesaian
              </label>
              <Textarea
                id="komplain-tanggapan"
                rows={3}
                value={tanggapan}
                onChange={(e) => setTanggapan(e.target.value)}
                placeholder="Mis. Nominal tunjangan sudah dicek dan diperbaiki pada slip gaji..."
                className="rounded-sm"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setResolvingItem(null)} className="rounded-sm">
                Batal
              </Button>
              <Button type="submit" disabled={saving} className="rounded-sm bg-[#047857] hover:bg-[#065F46] text-white">
                {saving ? "Menyimpan..." : "Tandai Selesai"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
