import { createContext, useContext, useEffect, useState } from "react";
import { NavLink, Outlet, Link } from "react-router-dom";
import { UserButton } from "@/components/auth/ClerkAuthProvider";
import {
  LayoutDashboard, Receipt, Truck, FileText, ClipboardList, Wallet, BookOpen, Users2, LineChart, Package,
  ArrowLeftRight, Boxes, ClipboardCheck, Building2, Tags, Settings, ShieldCheck, Mail, Menu, Loader2, Clock,
} from "lucide-react";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { useApi, errMsg } from "@/lib/api";
import { cn } from "@/lib/utils";

const MeCtx = createContext(null);
export const useMe = () => useContext(MeCtx);

export const NAV = [
  { group: "Ringkasan", items: [{ to: "/admin", label: "Dashboard", icon: LayoutDashboard, perm: "dashboard", end: true }] },
  { group: "Operasional Harian", items: [
    { to: "/admin/pengeluaran", label: "Pengeluaran / Belanja", icon: Receipt, perm: "expenses" },
    { to: "/admin/pengiriman", label: "Pengiriman Harian", icon: Truck, perm: "deliveries" },
  ] },
  { group: "Penjualan & Invoice", items: [
    { to: "/admin/invoice", label: "Invoice", icon: FileText, perm: "invoices" },
    { to: "/admin/rekap", label: "Rekap Katering", icon: ClipboardList, perm: "reports" },
    { to: "/admin/pembayaran", label: "Pembayaran Customer", icon: Wallet, perm: "payments" },
  ] },
  { group: "Keuangan", items: [
    { to: "/admin/kas", label: "Buku Kas", icon: BookOpen, perm: "cash" },
    { to: "/admin/piutang", label: "Kartu Piutang", icon: Users2, perm: "payments" },
    { to: "/admin/laba-rugi", label: "Laba & Rugi", icon: LineChart, perm: "reports" },
  ] },
  { group: "Logistik & Stok", items: [
    { to: "/admin/logistik/barang", label: "Master Barang", icon: Package, perm: "stock_read" },
    { to: "/admin/logistik/mutasi", label: "Logistik Masuk/Keluar", icon: ArrowLeftRight, perm: "stock_read" },
    { to: "/admin/logistik/rekap", label: "Rekap Pemakaian", icon: Boxes, perm: "stock_read" },
    { to: "/admin/logistik/opname", label: "Stock Opname", icon: ClipboardCheck, perm: "stock_read" },
  ] },
  { group: "Master & Pengaturan", items: [
    { to: "/admin/customer", label: "Master Customer", icon: Building2, perm: "master" },
    { to: "/admin/kategori", label: "Kategori Biaya", icon: Tags, perm: "master" },
    { to: "/admin/pesan", label: "Pesan Masuk", icon: Mail, perm: "messages_read" },
    { to: "/admin/pengguna", label: "Pengguna & Role", icon: ShieldCheck, perm: "users_read" },
    { to: "/admin/pengaturan", label: "Profil Perusahaan", icon: Settings, perm: "admin_only" },
  ] },
];

const ROLE_LABEL = {
  admin: "Super Admin",
  keuangan: "Admin Keuangan",
  katering: "Admin Katering",
  logistik: "Admin Logistik",
  owner: "Owner (Lihat Saja)",
  menunggu: "Menunggu persetujuan",
};
export const roleLabel = (r) => ROLE_LABEL[r] || r;

function NavList({ perms, onNav }) {
  return (
    <nav className="space-y-5">
      {NAV.map((g) => {
        const items = g.items.filter((i) => perms.includes(i.perm));
        if (!items.length) return null;
        return (
          <div key={g.group}>
            <div className="px-3 mb-1.5 text-xs font-medium text-slate-400">{g.group}</div>
            {items.map((i) => (
              <NavLink key={i.to} to={i.to} end={i.end} onClick={onNav}
                data-testid={`nav-${i.to.split("/").filter(Boolean).slice(1).join("-") || "dashboard"}`}
                className={({ isActive }) => cn("flex items-center gap-2.5 px-3 h-9 rounded-md text-sm transition-colors",
                  isActive ? "bg-emerald-50 text-emerald-800 font-medium" : "text-slate-600 hover:bg-slate-100")}>
                <i.icon className="h-4 w-4 shrink-0" />{i.label}
              </NavLink>
            ))}
          </div>
        );
      })}
    </nav>
  );
}

const Brand = () => (
  <Link to="/" className="flex items-center gap-2.5" data-testid="admin-brand">
    <img src="/img/msj-logo.png" alt="NCD Catering" className="h-9 w-auto object-contain shrink-0" />
    <div className="leading-tight">
      <div className="text-sm font-semibold text-slate-900">Nusantara Catering Demo</div>
      <div className="text-xs text-slate-500">Sistem Katering</div>
    </div>
  </Link>
);

function Pending({ me }) {
  return (
    <div className="min-h-screen grid place-items-center p-6 bg-slate-50">
      <div className="max-w-md text-center bg-white border border-slate-200 rounded-lg p-8" data-testid="pending-approval">
        <Clock className="h-10 w-10 text-amber-700 mx-auto" />
        <h1 className="text-xl font-semibold mt-4">Akun menunggu persetujuan</h1>
        <p className="text-sm text-slate-600 mt-2">Akun <b>{me.email || "Anda"}</b> sudah terdaftar. Minta Super Admin memberikan role (Admin Katering / Admin Logistik / Admin Keuangan / Owner) melalui menu Pengguna &amp; Role.</p>
        <div className="mt-6 flex justify-center"><UserButton /></div>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const api = useApi();
  const [me, setMe] = useState(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    api.get("/me").then((r) => setMe(r.data)).catch((e) => setError(errMsg(e)));
  }, [api]);

  if (error) return <div className="p-8 text-red-700" data-testid="me-error">{error}</div>;
  if (!me) return <div className="min-h-screen grid place-items-center"><Loader2 className="h-6 w-6 animate-spin text-emerald-700" /></div>;
  if (me.role === "menunggu") return <Pending me={me} />;

  return (
    <MeCtx.Provider value={me}>
      <div className="min-h-screen bg-slate-50 print-bg">
        <aside className="no-print hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col bg-white border-r border-slate-200">
          <div className="h-16 flex items-center px-5 border-b border-slate-200"><Brand /></div>
          <div className="flex-1 overflow-y-auto px-3 py-5"><NavList perms={me.perms} /></div>
        </aside>
        <div className="lg:pl-64">
          <header className="no-print sticky top-0 z-20 h-16 bg-white/95 border-b border-slate-200 flex items-center justify-between px-4 lg:px-8">
            <div className="flex items-center gap-3">
              <Sheet open={open} onOpenChange={setOpen}>
                <SheetTrigger asChild>
                  <button className="lg:hidden h-10 w-10 grid place-items-center rounded-md hover:bg-slate-100" aria-label="Menu" data-testid="mobile-menu-btn"><Menu className="h-5 w-5" /></button>
                </SheetTrigger>
                <SheetContent side="left" className="w-72 p-0 overflow-y-auto">
                  <SheetTitle className="sr-only">Menu</SheetTitle>
                  <div className="h-16 flex items-center px-5 border-b"><Brand /></div>
                  <div className="px-3 py-5"><NavList perms={me.perms} onNav={() => setOpen(false)} /></div>
                </SheetContent>
              </Sheet>
              <div className="lg:hidden"><Brand /></div>
            </div>
            <div className="flex items-center gap-3">
              {me.role === "owner" && (
                <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-200">
                  Mode Lihat Saja
                </span>
              )}
              <div className="text-right hidden sm:block">
                <div className="text-sm font-medium text-slate-800" data-testid="me-email">{me.name || me.email}</div>
                <div className="text-xs text-emerald-700" data-testid="me-role">{roleLabel(me.role)}</div>
              </div>
              <UserButton />
            </div>
          </header>
          <main className="print-main p-4 lg:p-8 max-w-[1320px]"><Outlet /></main>
        </div>
      </div>
    </MeCtx.Provider>
  );
}

export function Guard({ perm, children }) {
  const me = useMe();
  const perms = Array.isArray(perm) ? perm : [perm];
  if (!perms.some((p) => me.perms.includes(p))) {
    return <div className="p-8 bg-white border border-slate-200 rounded-lg text-sm text-slate-600" data-testid="no-access">Anda tidak memiliki akses ke halaman ini.</div>;
  }
  return children;
}
