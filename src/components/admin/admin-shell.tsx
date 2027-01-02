"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  LayoutDashboard,
  Package,
  Tags,
  Receipt,
  Settings,
  Users,
  LogOut,
  ExternalLink,
  Layers,
  Sun,
  Moon,
  Menu,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/providers/theme-provider";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/admin", label: "Ringkasan", icon: LayoutDashboard, exact: true },
  { href: "/admin/products", label: "Produk & Demo", icon: Package },
  { href: "/admin/pricing", label: "Harga & Paket", icon: Tags },
  { href: "/admin/orders", label: "Pesanan & Invoice", icon: Receipt },
  { href: "/admin/demo-leads", label: "Leads Demo", icon: Users },
  { href: "/admin/settings", label: "Pengaturan & SMTP", icon: Settings },
];

export function AdminShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    toast.success("Anda telah keluar dari panel admin.");
    router.push("/admin/login");
    router.refresh();
  };

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-border bg-card/70 sticky top-0 h-screen">
        <div className="flex h-16 items-center gap-2.5 px-5 border-b border-border">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500 text-white">
            <Layers className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="leading-none">
            <p className="font-display text-sm font-bold text-foreground">Educatech CMS</p>
            <p className="font-mono text-[10px] text-muted-foreground">educatech.my.id</p>
          </div>
        </div>

        <nav aria-label="Menu admin" className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 border border-indigo-500/25"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground border border-transparent"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-3 space-y-2">
          <Link
            href="/"
            className="flex items-center justify-between rounded-xl border border-border bg-background/60 px-3 py-2 text-xs font-medium text-foreground hover:bg-secondary"
          >
            <span>Lihat Website</span>
            <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
          </Link>
          <Button variant="ghost" size="sm" onClick={handleLogout} className="w-full justify-start text-rose-500 hover:bg-rose-500/10 hover:text-rose-500">
            <LogOut className="h-4 w-4" />
            Keluar
          </Button>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 flex w-72 flex-col bg-card border-r border-border p-4 h-full">
            <div className="flex items-center justify-between mb-6">
              <span className="font-display text-base font-bold">Educatech CMS</span>
              <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(false)} aria-label="Tutup menu">
                <X className="h-4 w-4" />
              </Button>
            </div>
            <nav className="flex-1 space-y-1">
              {NAV_ITEMS.map((item) => {
                const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium",
                      active
                        ? "bg-indigo-500/15 text-indigo-500"
                        : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <Button variant="ghost" onClick={handleLogout} className="justify-start text-rose-500">
              <LogOut className="h-4 w-4" />
              Keluar
            </Button>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-background/85 backdrop-blur-md px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka navigasi admin"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="min-w-0">
              <h1 className="font-display text-lg font-bold text-foreground truncate">{title}</h1>
              {subtitle && <p className="text-xs text-muted-foreground truncate hidden sm:block">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label="Ganti tema tampilan"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-cyan-300" />
              ) : (
                <Moon className="h-4 w-4 text-indigo-600" />
              )}
            </Button>
            <Button variant="outline" size="sm" asChild className="hidden sm:inline-flex">
              <Link href="/">
                Storefront <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
