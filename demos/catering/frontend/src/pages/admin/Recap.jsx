import { useState } from "react";
import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useData } from "@/lib/api";
import { rp, tgl, num, monthRange, downloadCSV } from "@/lib/format";
import { PageHeader, Panel, Field, NSelect, DateRange, FilterBar, Kpi, KpiRow, Loading } from "@/components/admin/common";
import { Letterhead } from "@/pages/admin/InvoiceDetail";
import { cn } from "@/lib/utils";

const HARI_ID = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN_EN_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parseIsoLocal(iso) {
  const [y, m, d] = (iso || "").split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function formatDayName(iso) {
  const dt = parseIsoLocal(iso);
  return dt ? HARI_ID[dt.getDay()] : "-";
}

function isSunday(iso) {
  const dt = parseIsoLocal(iso);
  return dt ? dt.getDay() === 0 : false;
}

function formatShortDate(iso) {
  const dt = parseIsoLocal(iso);
  if (!dt) return iso;
  const dd = String(dt.getDate()).padStart(2, "0");
  const mon = BULAN_EN_SHORT[dt.getMonth()];
  const yy = String(dt.getFullYear()).slice(-2);
  return `${dd}-${mon}-${yy}`;
}

const rpPlain = (v) => new Intl.NumberFormat("id-ID").format(Math.round(v || 0));

const Summary = ({ title, rows, testid }) => (
  <Panel className="overflow-auto" data-testid={testid}>
    <div className="px-4 pt-4 pb-2 font-semibold text-slate-900">{title}</div>
    <table className="tbl">
      <thead><tr><th>Nama</th><th className="num">Baris</th><th className="num">Porsi</th><th className="num">Nominal</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.name}><td>{r.name}</td><td className="num">{r.count}</td><td className="num">{num(r.qty)}</td><td className="num">{rp(r.total)}</td></tr>)}</tbody>
    </table>
  </Panel>
);

export default function Recap() {
  const [m0, m1] = monthRange(-1);
  const [start, setStart] = useState(m0);
  const [end, setEnd] = useState(m1);
  const [cid, setCid] = useState("");
  const [formatMode, setFormatMode] = useState("rupiah"); // "rupiah" (Format 2) | "shift" (Format 1)
  const { data, loading } = useData("/reports/recap", { start, end, customer_id: cid || undefined });
  const { data: customers } = useData("/customers");
  const { data: company } = useData("/settings");

  const selectedCustomer = (customers || []).find((c) => c.id === cid);
  const cname = selectedCustomer?.name || "Semua customer";
  const dailyShifts = data?.daily_shifts || [];
  const totals = data?.shift_totals || { shift1: 0, shift2: 0, shift3: 0, total_qty: 0, total_amount: 0, unit_price: 0, single_price: true };

  const csvShift = () =>
    downloadCSV(
      `rekap_katering_${cname.replace(/\s+/g, "_")}_${start}_${end}.csv`,
      ["NO", "HARI", "TGL", "SHIFT I", "SHIFT II", "SHIFT III", "TOTAL", "TOTAL RUPIAH"],
      dailyShifts.map((d, idx) => [
        idx + 1,
        formatDayName(d.date),
        formatShortDate(d.date),
        d.shift1 || 0,
        d.shift2 || 0,
        d.shift3 || 0,
        d.total_qty || 0,
        d.total_amount || 0,
      ])
    );

  return (
    <div data-testid="recap-page">
      <PageHeader title="Rekap Katering per Customer" desc="Rekapitulasi porsi terkirim per shift sesuai format resmi Nusantara Catering Demo.">
        <Button variant="outline" onClick={csvShift} disabled={!data} data-testid="recap-export">
          <Download className="h-4 w-4 mr-1" />Export Excel (CSV)
        </Button>
        <Button className="bg-emerald-700 hover:bg-emerald-800" onClick={() => window.print()} data-testid="recap-print">
          <Printer className="h-4 w-4 mr-1" />Cetak / PDF
        </Button>
      </PageHeader>
      <FilterBar>
        <Field label="Customer">
          <NSelect value={cid} onChange={(e) => setCid(e.target.value)} data-testid="recap-customer">
            <option value="">Semua customer</option>
            {(customers || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </NSelect>
        </Field>
        <DateRange start={start} end={end} setStart={setStart} setEnd={setEnd} prefix="recap" />
        <Field label="Format cetak">
          <NSelect value={formatMode} onChange={(e) => setFormatMode(e.target.value)} data-testid="recap-format">
            <option value="rupiah">Lengkap (+ Total &amp; Rupiah)</option>
            <option value="shift">Ringkas per Shift (I, II, III)</option>
          </NSelect>
        </Field>
      </FilterBar>

      {loading || !data ? (
        <Loading />
      ) : (
        <>
          <div className="print-area bg-white border border-slate-200 rounded-lg p-6 md:p-8 max-w-4xl mb-6 text-slate-900">
            {formatMode === "rupiah" && company && (
              <div className="mb-5">
                <Letterhead c={company} />
              </div>
            )}

            <div className="mb-3">
              {selectedCustomer && (
                <div className="text-lg font-bold uppercase tracking-tight text-slate-900">
                  {selectedCustomer.name}
                  {selectedCustomer.location ? ` (${selectedCustomer.location})` : ""}
                </div>
              )}
              <div className="text-sm font-bold uppercase tracking-wide text-slate-900 mt-1">
                REKAP KATERING {(company?.company_name || "Nusantara Catering Demo").toUpperCase()}
              </div>
              <div className="text-xs font-semibold text-slate-700">
                Periode {tgl(start)} s/d {tgl(end)}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse border-2 border-slate-900" data-testid="recap-daily">
                <thead>
                  <tr className="bg-slate-50 font-bold text-slate-900">
                    <th rowSpan={2} className="border border-slate-900 px-2 py-1.5 text-center w-10">NO</th>
                    <th rowSpan={2} className="border border-slate-900 px-2.5 py-1.5 text-left w-24">HARI</th>
                    <th rowSpan={2} className="border border-slate-900 px-2.5 py-1.5 text-center w-24">TGL</th>
                    <th
                      colSpan={formatMode === "rupiah" ? 5 : 3}
                      className="border border-slate-900 px-2 py-1 text-center tracking-wide"
                    >
                      KATERING/SHIFT
                    </th>
                  </tr>
                  <tr className="bg-slate-50 font-bold text-slate-900">
                    <th className="border border-slate-900 px-2 py-1 text-center w-16">I</th>
                    <th className="border border-slate-900 px-2 py-1 text-center w-16">II</th>
                    <th className="border border-slate-900 px-2 py-1 text-center w-16">III</th>
                    {formatMode === "rupiah" && (
                      <>
                        <th className="border border-slate-900 px-2 py-1 text-center w-20">TOTAL</th>
                        <th className="border border-slate-900 px-2.5 py-1 text-center w-32">TOTAL RUPIAH</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {dailyShifts.map((d, idx) => {
                    const sunday = isSunday(d.date);
                    return (
                      <tr key={d.date} className="tnum">
                        <td className="border border-slate-900 px-2 py-1 text-center">{idx + 1}</td>
                        <td className={cn("border border-slate-900 px-2.5 py-1", sunday && "text-red-600 font-medium")}>
                          {formatDayName(d.date)}
                        </td>
                        <td className="border border-slate-900 px-2.5 py-1 text-center whitespace-nowrap">
                          {formatShortDate(d.date)}
                        </td>
                        <td className="border border-slate-900 px-2 py-1 text-center">
                          {d.shift1 ? num(d.shift1) : ""}
                        </td>
                        <td className="border border-slate-900 px-2 py-1 text-center">
                          {d.shift2 ? num(d.shift2) : ""}
                        </td>
                        <td className="border border-slate-900 px-2 py-1 text-center">
                          {d.shift3 ? num(d.shift3) : ""}
                        </td>
                        {formatMode === "rupiah" && (
                          <>
                            <td className="border border-slate-900 px-2 py-1 text-center font-medium">
                              {d.total_qty ? num(d.total_qty) : ""}
                            </td>
                            <td className="border border-slate-900 px-2.5 py-1 whitespace-nowrap">
                              {d.total_amount ? (
                                <div className="flex justify-between gap-2">
                                  <span>Rp</span>
                                  <span>{rpPlain(d.total_amount)}</span>
                                </div>
                              ) : ""}
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                  {!dailyShifts.length && (
                    <tr>
                      <td
                        colSpan={formatMode === "rupiah" ? 8 : 6}
                        className="border border-slate-900 px-3 py-6 text-center text-slate-500"
                      >
                        Tidak ada data pengiriman pada periode ini.
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  {formatMode === "rupiah" ? (
                    <tr className="font-bold bg-slate-50 tnum">
                      <td colSpan={6} className="border border-slate-900 px-3 py-1.5 text-center tracking-wide">
                        TOTAL ORDERAN
                      </td>
                      <td className="border border-slate-900 px-2 py-1.5 text-center">{num(totals.total_qty)}</td>
                      <td className="border border-slate-900 px-2.5 py-1.5 whitespace-nowrap">
                        <div className="flex justify-between gap-2">
                          <span>Rp</span>
                          <span>{rpPlain(totals.total_amount)}</span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    <tr className="font-bold bg-slate-50 tnum">
                      <td colSpan={3} className="border border-slate-900 px-3 py-1.5 text-center tracking-wide">
                        TOTAL
                      </td>
                      <td className="border border-slate-900 px-2 py-1.5 text-center">{num(totals.shift1)}</td>
                      <td className="border border-slate-900 px-2 py-1.5 text-center">{num(totals.shift2)}</td>
                      <td className="border border-slate-900 px-2 py-1.5 text-center">{num(totals.shift3)}</td>
                    </tr>
                  )}
                </tfoot>
              </table>
            </div>

            {formatMode === "shift" ? (
              <div className="mt-5 flex flex-wrap items-end justify-between gap-4 text-xs tnum">
                <div className="flex flex-wrap items-end gap-8">
                  <div className="font-semibold">KATERING SHIFT 1,2, &amp; 3 =</div>
                  <div className="text-center">
                    <div className="text-[11px] font-semibold text-slate-600 mb-0.5">QTY KIRIM</div>
                    <div className="font-bold text-sm">{num(totals.total_qty)}</div>
                  </div>
                  <div className="text-center">
                    <div className="text-[11px] font-semibold text-slate-600 mb-0.5">
                      {totals.single_price ? "HARGA" : "HARGA RATA2"}
                    </div>
                    <div className="font-bold text-sm">Rp {rpPlain(totals.unit_price)}</div>
                  </div>
                </div>
                <div className="font-bold text-sm border-b-4 border-double border-slate-900 pb-0.5 px-3 min-w-[140px] flex justify-between gap-4">
                  <span>Rp</span>
                  <span>{rpPlain(totals.total_amount)}</span>
                </div>
              </div>
            ) : (
              <div className="mt-10 flex justify-end">
                <div className="text-center text-xs min-w-[180px]">
                  <div>Hormat Kami</div>
                  <div className="h-16" />
                  <div className="font-semibold uppercase">
                    ({company?.director || "Nama Direktur"})
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="no-print">
            <KpiRow>
              <Kpi label="Total porsi terkirim" value={num(data.total_qty)} testid="recap-qty" />
              <Kpi label="Nominal total" value={rp(data.total)} testid="recap-total" />
              <Kpi label="Sudah ditagih" value={rp(data.invoiced)} />
              <Kpi label="Belum ditagih" value={rp(data.uninvoiced)} />
            </KpiRow>
            <div className="grid lg:grid-cols-2 gap-4">
              {!cid && <Summary title="Per customer" rows={data.by_customer} testid="recap-by-customer" />}
              <Summary title="Per jenis menu / paket" rows={data.by_package} testid="recap-by-package" />
              <Summary title="Per shift / line / lokasi" rows={data.by_note} testid="recap-by-note" />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
