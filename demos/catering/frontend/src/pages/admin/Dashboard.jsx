import { Link } from "react-router-dom";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend, PieChart, Pie, Cell } from "recharts";
import { useData } from "@/lib/api";
import { rp, tgl, bulan } from "@/lib/format";
import { PageHeader, Panel, Kpi, KpiRow, Loading, StatusPill } from "@/components/admin/common";
import { useMe, NAV } from "@/components/admin/AdminLayout";

const COLORS = ["#047857", "#b45309", "#0284c7", "#6366f1", "#be123c", "#0d9488", "#a16207", "#64748b"];
const short = (v) => (Math.abs(v) >= 1e9 ? `${(v / 1e9).toFixed(1)} M` : `${Math.round(v / 1e6)} jt`);

function QuickLinks() {
  const me = useMe();
  const items = NAV.flatMap((g) => g.items).filter((i) => i.perm !== "dashboard" && me.perms.includes(i.perm));
  return (
    <div>
      <PageHeader title={`Selamat datang, ${me.name || me.email}`} desc="Pilih modul yang ingin Anda kerjakan hari ini." />
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {items.map((i) => (
          <Link key={i.to} to={i.to} className="bg-white border border-slate-200 rounded-lg p-5 hover:border-emerald-600 transition-colors" data-testid={`quick-${i.to.split("/").pop()}`}>
            <i.icon className="h-6 w-6 text-emerald-700" />
            <div className="mt-3 font-medium text-slate-900">{i.label}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function ExecDashboard() {
  const { data, loading } = useData("/dashboard");
  if (loading || !data) return <Loading />;
  const month = bulan(data.month_start.slice(0, 7));
  return (
    <div data-testid="dashboard-page">
      <PageHeader title="Dashboard Eksekutif" desc={`Ringkasan ${month} (per ${tgl(data.today)})`} />
      <KpiRow cols={5}>
        <Kpi label="Total Penjualan Bulan Ini" value={rp(data.sales_month)} testid="kpi-sales" />
        <Kpi label="Total Pengeluaran" value={rp(data.expense_month)} testid="kpi-expense" />
        <Kpi label="Estimasi Laba/Rugi Bersih" value={rp(data.profit_month)} tone={data.profit_month < 0 ? "neg" : "pos"} testid="kpi-profit" />
        <Kpi label="Saldo Kas Saat Ini" value={rp(data.cash_balance)} testid="kpi-cash" />
        <Kpi label="Total Piutang Customer" value={rp(data.receivable)} testid="kpi-receivable" />
      </KpiRow>
      <div className="grid lg:grid-cols-3 gap-4">
        <Panel className="p-5 lg:col-span-2" data-testid="trend-chart">
          <h2 className="font-semibold text-slate-900">Tren pendapatan vs pengeluaran</h2>
          <p className="text-xs text-slate-500">Per bulan, 6 bulan terakhir</p>
          <div className="h-72 mt-4">
            <ResponsiveContainer>
              <BarChart data={data.trend} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={short} tick={{ fontSize: 12 }} width={56} />
                <Tooltip formatter={(v) => rp(v)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="pendapatan" name="Pendapatan" fill="#047857" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pengeluaran" name="Pengeluaran" fill="#b45309" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel className="p-5" data-testid="dist-chart">
          <h2 className="font-semibold text-slate-900">Distribusi pengeluaran</h2>
          <p className="text-xs text-slate-500">Per sub-kategori, {month}</p>
          <div className="h-48 mt-2">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={data.expense_dist} dataKey="total" nameKey="name" innerRadius={45} outerRadius={80} paddingAngle={1}>
                  {data.expense_dist.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v) => rp(v)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="mt-2 space-y-1.5 text-sm max-h-40 overflow-auto">
            {data.expense_dist.map((d, i) => (
              <li key={d.name} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 truncate"><span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: COLORS[i % COLORS.length] }} />{d.name}</span>
                <span className="tnum text-slate-700">{rp(d.total)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <Panel className="mt-4">
        <div className="flex items-center justify-between p-5 pb-3">
          <h2 className="font-semibold text-slate-900">Invoice belum lunas</h2>
          <Link to="/admin/pembayaran" className="text-sm text-emerald-700 hover:underline" data-testid="dash-to-payments">Catat pembayaran</Link>
        </div>
        <div className="overflow-auto">
          <table className="tbl">
            <thead><tr><th>No. Invoice</th><th>Customer</th><th>Jatuh tempo</th><th className="num">Sisa tagihan</th><th>Status</th></tr></thead>
            <tbody>
              {data.unpaid_invoices.map((i) => (
                <tr key={i.id}>
                  <td className="whitespace-nowrap"><Link className="text-emerald-700 hover:underline" to={`/admin/invoice/${i.id}`}>{i.number}</Link></td>
                  <td>{i.customer_name}</td>
                  <td className="whitespace-nowrap">{tgl(i.due_date)}</td>
                  <td className="num">{rp(i.total - i.paid)}</td>
                  <td><StatusPill status={i.status} /></td>
                </tr>
              ))}
              {!data.unpaid_invoices.length && <tr><td colSpan={5} className="text-center py-8 text-slate-500">Semua invoice sudah lunas.</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

export default function Dashboard() {
  const me = useMe();
  return me.perms.includes("dashboard") ? <ExecDashboard /> : <QuickLinks />;
}
