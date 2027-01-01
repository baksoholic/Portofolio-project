"use client";

import * as React from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronUp,
  Home,
  RotateCcw,
  ShoppingBag,
  Layers,
  Moon,
  Sun,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/providers/theme-provider";
import { cn, DEMO_PROJECTS } from "@/lib/utils";

interface DemoSwitcherDockProps {
  currentSlug: string;
  brandName: string;
  onReset: () => void;
  autoResetNotice?: string;
}

export function DemoSwitcherDock({
  currentSlug,
  brandName,
  onReset,
  autoResetNotice = "Sandbox Lokal Terisolasi",
}: DemoSwitcherDockProps) {
  const { theme, toggleTheme } = useTheme();
  const [expanded, setExpanded] = React.useState(false);

  return (
    <div
      className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 max-w-[calc(100vw-1.5rem)] no-print"
      role="region"
      aria-label="Navigasi Demo Sandbox"
    >
      <div className="glass-surface rounded-2xl shadow-2xl border border-indigo-500/30 overflow-hidden">
        {/* Expanded Project Switcher Drawer */}
        {expanded && (
          <div className="border-b border-border/70 p-3 bg-card/95">
            <div className="mb-2 flex items-center justify-between gap-2 px-1">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Pilih Live Demo ({DEMO_PROJECTS.length} Sistem)
              </span>
              <span className="font-mono text-[10px] text-cyan-600 dark:text-cyan-400">
                {autoResetNotice}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {DEMO_PROJECTS.map((demo) => {
                const active = demo.slug === currentSlug;
                return (
                  <Link
                    key={demo.slug}
                    href={`/demo/${demo.slug}`}
                    onClick={() => setExpanded(false)}
                    className={cn(
                      "rounded-xl border px-3 py-2 text-left transition-colors",
                      active
                        ? "border-indigo-500/60 bg-indigo-500/15 text-foreground"
                        : "border-border bg-background/60 text-muted-foreground hover:bg-secondary hover:text-foreground"
                    )}
                  >
                    <p className="text-xs font-semibold leading-tight">{demo.label}</p>
                    <p className="text-[10px] opacity-80 truncate">{demo.shortDesc}</p>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Compact Floating Bar */}
        <div className="flex items-center gap-1.5 px-2.5 py-2 overflow-x-auto">
          <Link
            href="/"
            title={`Kembali ke ${brandName}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted-foreground transition hover:bg-secondary hover:text-foreground shrink-0"
          >
            <Home className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Beranda</span>
          </Link>

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background/80 px-2.5 text-xs font-semibold text-foreground transition hover:border-indigo-500/50 shrink-0"
          >
            <Layers className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
            <span>
              {DEMO_PROJECTS.find((d) => d.slug === currentSlug)?.label || currentSlug}
            </span>
            {expanded ? (
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
            )}
          </button>

          <Button
            variant="ghost"
            size="sm"
            onClick={onReset}
            className="h-8 px-2.5 text-xs shrink-0"
            title="Reset data demo ke kondisi awal"
          >
            <RotateCcw className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
            <span className="hidden md:inline">Reset Data Demo</span>
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label="Ganti mode terang atau gelap"
            className="h-8 w-8 shrink-0"
          >
            {theme === "dark" ? (
              <Sun className="h-3.5 w-3.5 text-cyan-300" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-indigo-600" />
            )}
          </Button>

          <Button size="sm" asChild className="h-8 px-3 text-xs shrink-0">
            <Link href={`/products/${currentSlug}`}>
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Pesan / Kustomisasi</span>
              <span className="sm:hidden">Pesan</span>
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
