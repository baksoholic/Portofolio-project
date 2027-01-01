import { useState } from "react";
import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useData } from "@/lib/api";
import { num, monthRange, tgl, downloadCSV } from "@/lib/format";
import { PageHeader, Loading, TableWrap, DateRange, FilterBar } from "@/components/admin/common";

export default function StockRecap() {
  const [m0, m1] = monthRange(-1);
  const [start, setStart] = useState(m0);
  const [end, setEnd] = useState(m1);
  const { data, loading } = useData("/logistics/recap", { start, end });
  const csv = () => downloadCSV(`rekap_logistik_${start}_${end}.csv`, ["Kode", "Nama", "Satuan", "Stok awal", "Masuk", "Keluar", "Penyesuaian", "Stok akhir"],
    data.map((r) => [r.code, r.name, r.unit, r.opening, r.in, r.out, r.adjust, r.closing]));
  return (
    <div data-testid="stockrecap-page">
      <PageHeader title="Rekap Pemakaian Logistik" desc={`Stok Awal + Masuk − Keluar (± penyesuaian opname) = Stok Akhir Teoritis · ${tgl(start)} s/d ${tgl(end)}`}>
        <Button variant="outline" onClick={csv} disabled={!data} data-testid="stockrecap-export"><Download className="h-4 w-4 mr-1" />Export CSV</Button>
        <Button className="bg-emerald-700 hover:bg-emerald-800" onClick={() => window.print()} data-testid="stockrecap-print"><Printer className="h-4 w-4 mr-1" />Cetak</Button>
      </PageHeader>
      <FilterBar><DateRange start={start} end={end} setStart={setStart} setEnd={setEnd} prefix="srecap" /></FilterBar>
      {loading || !data ? <Loading /> : (
        <TableWrap className="print-area">
          <table className="tbl" data-testid="stockrecap-table">
            <thead><tr><th>Kode</th><th>Nama barang</th><th>Satuan</th><th className="num">Stok awal</th><th className="num">Masuk</th><th className="num">Keluar</th><th className="num">Penyesuaian</th><th className="num">Stok akhir</th></tr></thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.id} data-testid="stockrecap-row">
                  <td className="whitespace-nowrap font-medium">{r.code}</td><td>{r.name}</td><td>{r.unit}</td>
                  <td className="num">{num(r.opening)}</td><td className="num text-emerald-700">{num(r.in)}</td><td className="num text-red-700">{num(r.out)}</td>
                  <td className="num">{num(r.adjust)}</td><td className="num font-semibold">{num(r.closing)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
    </div>
  );
}
