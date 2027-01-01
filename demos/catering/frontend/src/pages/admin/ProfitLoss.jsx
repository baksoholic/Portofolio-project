import { useState } from "react";
import { Printer, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useData } from "@/lib/api";
import { rp, num, tgl, monthRange, yearRange } from "@/lib/format";
import { PageHeader, Panel, Loading, DateRange } from "@/components/admin/common";
import { Letterhead } from "@/pages/admin/InvoiceDetail";
import { cn } from "@/lib/utils";

const Line = ({ label, value, bold, indent, neg, testid }) => (
  <div className={cn("flex justify-between py-1.5 text-sm", indent && "pl-5 text-slate-700", bold && "font-semibold border-t border-slate-200 pt-2")}>
    <span>{label}</span><span className={cn("tnum", neg && "text-red-700")} data-testid={testid}>{rp(value)}</span>
  </div>
);

const Section = ({ title, children }) => (
  <div className="mt-6"><div className="text-sm font-bold text-emerald-900 mb-1">{title}</div>{children}</div>
);

export default function ProfitLoss() {
  const [m0, m1] = monthRange();
  const [start, setStart] = useState(m0);
  const [end, setEnd] = useState(m1);
  const [showStock, setShowStock] = useState(false);
  const { data, loading } = useData("/reports/pnl", { start, end });
  const { data: company } = useData("/settings");
  const quick = [["Bulan ini", monthRange()], ["Bulan lalu", monthRange(-1)], ["Tahun ini", yearRange()]];
  return (
    <div data-testid="pnl-page">
      <PageHeader title="Laporan Laba & Rugi" desc="Dihitung otomatis dari pengiriman, pendapatan kas lain-lain, dan pengeluaran.">
        <Button className="bg-emerald-700 hover:bg-emerald-800" onClick={() => window.print()} data-testid="pnl-print"><Printer className="h-4 w-4 mr-1" />Cetak / PDF</Button>
      </PageHeader>
      <Panel className="p-4 mb-4 flex flex-wrap items-end gap-3 no-print">
        <div className="grid grid-cols-2 gap-3 w-full sm:w-96"><DateRange start={start} end={end} setStart={setStart} setEnd={setEnd} prefix="pnl" /></div>
        {quick.map(([l, [a, b]]) => (
          <button key={l} onClick={() => { setStart(a); setEnd(b); }} className={cn("h-9 px-3 rounded-full border text-sm", start === a && end === b ? "border-emerald-700 bg-emerald-50 text-emerald-800" : "border-slate-300 hover:bg-slate-50")} data-testid={`pnl-quick-${l.replace(/\s/g, "-").toLowerCase()}`}>{l}</button>
        ))}
      </Panel>
      {loading || !data ? <Loading /> : (
        <Panel className="print-area p-6 md:p-10 max-w-3xl">
          {company && <div className="hidden print:block mb-4"><Letterhead c={company} /></div>}
          <div className="text-center">
            <div className="text-lg font-bold">LAPORAN LABA RUGI</div>
            <div className="text-sm text-slate-600">{company?.company_name}</div>
            <div className="text-sm text-slate-600">Periode {tgl(data.start)} s/d {tgl(data.end)}</div>
          </div>
          <Section title="Pendapatan & Penjualan">
            {data.sales.map((s) => <Line key={s.name} label={`Penjualan katering — ${s.name}`} value={s.total} indent />)}
            {data.other_income.map((s) => <Line key={s.name} label={`Pendapatan lain-lain — ${s.name}`} value={s.total} indent />)}
            <Line label="Total pendapatan" value={data.revenue} bold testid="pnl-revenue" />
          </Section>
          <Section title="Harga Pokok Penjualan (HPP)">
            <Line
              label={`Persediaan awal logistik (${data.opening_source?.type === "opname" ? `opname ${tgl(data.opening_source.date)}` : "catatan sistem"})`}
              value={data.opening_stock}
              indent
              testid="pnl-opening-stock"
            />
            <div className="pl-5 pt-1 text-xs font-medium text-slate-500">Pembelian / Belanja Bahan</div>
            {data.hpp.map((s) => <Line key={s.name} label={s.name} value={s.total} indent />)}
            <Line label="Total belanja bahan" value={data.total_purchases} indent />
            <Line label="Barang tersedia untuk dipakai (Stok awal + Belanja)" value={data.available_goods} bold />
            <Line
              label={`Dikurangi: Persediaan akhir logistik (${data.closing_source?.type === "opname" ? `opname ${tgl(data.closing_source.date)}` : "catatan sistem"})`}
              value={-data.closing_stock}
              indent
              neg
              testid="pnl-closing-stock"
            />
            <Line label="Total HPP (Pemakaian bahan)" value={data.total_hpp} bold testid="pnl-hpp" />
            {data.opname_variance?.opname_count > 0 && (
              <div className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <div className="font-semibold">Catatan Tracking Selisih (Loss) Stock Opname periode ini</div>
                <div className="mt-0.5 flex flex-wrap gap-x-4 gap-y-0.5">
                  <span>Kurang (Loss): <b className="text-red-700 tnum">-{rp(data.opname_variance.shortage_value)}</b></span>
                  <span>Lebih: <b className="text-emerald-700 tnum">+{rp(data.opname_variance.overage_value)}</b></span>
                  <span>Net Gap: <b className="tnum">{data.opname_variance.net_diff_value > 0 ? "+" : ""}{rp(data.opname_variance.net_diff_value)}</b></span>
                </div>
                <div className="text-[11px] text-amber-800/90 mt-0.5">
                  Nilai di atas hanya untuk tracking gap/loss bulanan (tidak dihitung ganda karena HPP sudah memakai angka fisik stock opname manual).
                </div>
              </div>
            )}
            {data.stock_items?.length > 0 && (
              <div className="mt-2 no-print">
                <button
                  type="button"
                  onClick={() => setShowStock((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-900"
                  data-testid="pnl-stock-toggle"
                >
                  {showStock ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  {showStock ? "Sembunyikan" : "Lihat"} rincian nilai stok logistik ({data.stock_items.length} barang)
                </button>
                {data.unpriced_count > 0 && (
                  <p className="text-xs text-amber-700 mt-1">
                    {data.unpriced_count} barang belum memiliki harga rata-rata belanja. Isi harga acuan di Master Barang agar valuasi stok lebih akurat.
                  </p>
                )}
                {showStock && (
                  <div className="mt-2 overflow-x-auto border border-slate-200 rounded-md">
                    <table className="tbl text-xs">
                      <thead>
                        <tr>
                          <th>Barang</th>
                          <th className="num">Stok awal</th>
                          <th className="num">Nilai awal</th>
                          <th className="num">Stok akhir</th>
                          <th className="num">Harga satuan</th>
                          <th className="num">Nilai akhir</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.stock_items.map((it) => (
                          <tr key={it.item_id}>
                            <td>
                              <div className="font-medium">{it.code} — {it.name}</div>
                              <div className="text-[11px] text-slate-500">{it.price_source}</div>
                            </td>
                            <td className="num">{num(it.opening_qty)} {it.unit}</td>
                            <td className="num">{rp(it.opening_value)}</td>
                            <td className="num">{num(it.closing_qty)} {it.unit}</td>
                            <td className="num">{it.closing_cost ? rp(it.closing_cost) : "-"}</td>
                            <td className="num font-medium">{rp(it.closing_value)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </Section>
          <div className="mt-4 bg-emerald-50 rounded-md px-3"><Line label={`Laba kotor (margin ${data.gross_margin}%)`} value={data.gross_profit} bold neg={data.gross_profit < 0} testid="pnl-gross" /></div>
          <Section title="Biaya Operasional">
            {data.operational.map((s) => <Line key={s.name} label={s.name} value={s.total} indent />)}
            <Line label="Total biaya operasional" value={data.total_operational} bold testid="pnl-ops" />
          </Section>
          <div className={cn("mt-6 rounded-md px-4 py-3 flex justify-between items-center", data.net_profit < 0 ? "bg-red-50 text-red-800" : "bg-emerald-700 text-white")}>
            <div>
              <div className="font-bold">{data.net_profit < 0 ? "RUGI BERSIH" : "LABA BERSIH"}</div>
              <div className="text-xs opacity-90">Margin bersih {data.net_margin}%</div>
            </div>
            <div className="text-xl font-bold tnum" data-testid="pnl-net">{rp(data.net_profit)}</div>
          </div>
        </Panel>
      )}
    </div>
  );
}
