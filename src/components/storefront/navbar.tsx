"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Command as CommandIcon,
  ExternalLink,
  Moon,
  Search,
  ShoppingBag,
  Sun,
  Menu,
  X,
  ArrowRight,
  Layers,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useTheme } from "@/components/providers/theme-provider";
import { useCart } from "@/components/providers/cart-provider";
import { useDemoAccess } from "@/components/providers/demo-access-provider";
import { cn } from "@/lib/utils";

export interface NavbarProduct {
  slug: string;
  name: string;
  category: string;
  demoUrl: string;
  demoEnabled: boolean;
}

interface NavbarProps {
  brandName: string;
  domain: string;
  products: NavbarProduct[];
  demoGateEnabled?: boolean;
}

export function Navbar({ brandName, domain, products, demoGateEnabled = true }: NavbarProps) {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { totalCount, setIsOpen } = useCart();
  const { openDemoModal } = useDemoAccess();
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [scrolled, setScrolled] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const navLinks = [
    { href: "/#katalog", label: "Katalog" },
    { href: "/#galeri", label: "Galeri" },
    { href: "/#layanan", label: "Paket & Harga" },
    { href: "/#alur", label: "Alur Kerja" },
    { href: "/#faq", label: "FAQ" },
  ];

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-40 w-full transition-all duration-200",
          scrolled
            ? "glass-surface border-b shadow-sm"
            : "bg-background/80 backdrop-blur-md border-b border-transparent"
        )}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500 text-white shadow-sm shadow-indigo-500/20 transition-transform group-hover:scale-105">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="flex flex-col leading-none">
              <span className="font-display text-base font-bold tracking-tight text-foreground">
                {brandName}
                <span className="text-indigo-500">.</span>
              </span>
              <span className="font-mono text-[10px] text-muted-foreground">{domain}</span>
            </div>
          </Link>

          <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary/70 hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Buka pencarian cepat (Ctrl+K)"
              className="hidden sm:inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-secondary/50 px-3 text-xs text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cari sistem...</span>
              <kbd className="ml-1 inline-flex items-center gap-0.5 rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px]">
                <CommandIcon className="h-2.5 w-2.5" aria-hidden="true" />K
              </kbd>
            </button>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSearchOpen(true)}
              className="sm:hidden"
              aria-label="Cari produk"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
              title={theme === "dark" ? "Mode Terang" : "Mode Gelap"}
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-cyan-300" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              )}
            </Button>

            <Button
              variant="outline"
              size="icon"
              onClick={() => setIsOpen(true)}
              aria-label={`Buka keranjang pesanan (${totalCount} item)`}
              className="relative"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              {totalCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 px-1 font-mono text-[10px] font-bold text-white shadow">
                  {totalCount}
                </span>
              )}
            </Button>

            <Link href="/admin" className="hidden lg:inline-flex">
              <Button variant="secondary" size="sm">
                <ShieldCheck className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                CMS
              </Button>
            </Link>

            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? "Tutup menu" : "Buka menu"}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-border bg-card/95 backdrop-blur-lg px-4 py-4 space-y-2">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="block rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-secondary"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/admin"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5 text-sm font-medium text-foreground hover:bg-secondary"
            >
              <span>Panel Admin CMS</span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          </div>
        )}
      </header>

      <CommandDialog open={searchOpen} onOpenChange={setSearchOpen} title="Cari Produk & Demo">
        <CommandInput placeholder="Ketik nama aplikasi, kategori, atau halaman..." />
        <CommandList>
          <CommandEmpty>Tidak ditemukan hasil yang cocok.</CommandEmpty>
          <CommandGroup heading="Produk & Live Demo">
            {products.map((prod) => (
              <CommandItem
                key={prod.slug}
                value={`${prod.name} ${prod.category} ${prod.slug}`}
                onSelect={() => {
                  setSearchOpen(false);
                  router.push(`/products/${prod.slug}`);
                }}
              >
                <div className="flex flex-1 items-center justify-between gap-2 min-w-0">
                  <div className="min-w-0">
                    <div className="font-medium text-foreground truncate">{prod.name}</div>
                    <div className="text-xs text-muted-foreground">{prod.category}</div>
                  </div>
                  <span className="font-mono text-[10px] text-indigo-500 dark:text-indigo-300 shrink-0">
                    Detail →
                  </span>
                </div>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Akses Langsung Demo Sandbox">
            {products
              .filter((p) => p.demoEnabled)
              .map((prod) => (
                <CommandItem
                  key={`demo-${prod.slug}`}
                  value={`demo live ${prod.name} ${prod.slug}`}
                  onSelect={() => {
                    setSearchOpen(false);
                    openDemoModal(
                      { slug: prod.slug, name: prod.name, demoUrl: prod.demoUrl },
                      demoGateEnabled
                    );
                  }}
                >
                  <ExternalLink className="h-4 w-4 text-cyan-500 shrink-0" />
                  <span className="truncate">Coba Demo: {prod.name}</span>
                </CommandItem>
              ))}
          </CommandGroup>
          <CommandGroup heading="Navigasi Cepat">
            <CommandItem onSelect={() => { setSearchOpen(false); router.push("/checkout"); }}>
              Buka Halaman Checkout
            </CommandItem>
            <CommandItem onSelect={() => { setSearchOpen(false); router.push("/admin"); }}>
              Masuk Panel Admin CMS (/admin)
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
