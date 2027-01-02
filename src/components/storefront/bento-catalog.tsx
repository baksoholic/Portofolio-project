"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpRight,
  BookOpen,
  Building2,
  ClipboardCheck,
  ExternalLink,
  FileText,
  GraduationCap,
  Play,
  Store,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useDemoAccess } from "@/components/providers/demo-access-provider";
import { cn, formatRupiah } from "@/lib/utils";

export interface CatalogProduct {
  id: string;
  slug: string;
  name: string;
  caseStudySublabel: string | null;
  category: string;
  shortSummary: string;
  techStack: string[];
  installEstimate: string;
  accentToken: string;
  bentoSpan: string;
  demoEnabled: boolean;
  demoUrl: string;
  demoAdapterType: string;
  pricingPackages: Array<{
    id: string;
    name: string;
    priceIdr: number;
    isPriceVisible: boolean;
  }>;
}

interface BentoCatalogProps {
  products: CatalogProduct[];
  priceDisplayMode: "SHOW_PRICE" | "CONTACT_FOR_PRICE" | "AUTO";
  demoGateEnabled?: boolean;
}

const CATEGORIES = ["Semua", "SDM & Operasional", "Pendidikan", "Bisnis & F&B", "Workflow"];

/**
 * Pack 2-col (wide) and 1-col (normal) cards into 3-column rows without
 * leaving trailing holes or relying on CSS `grid-auto-flow: dense`, so the
 * DOM order and keyboard Tab order always match the visual grid order.
 */
function packBentoForThreeCols(items: CatalogProduct[]): CatalogProduct[] {
  const result: CatalogProduct[] = [];
  const deferredWide: CatalogProduct[] = [];
  let col = 0;

  const flushDeferred = () => {
    while (col === 0 && deferredWide.length > 0) {
      const nextWide = deferredWide.shift()!;
      result.push(nextWide);
      col = 2;
    }
  };

  for (const item of items) {
    if (item.bentoSpan === "wide") {
      if (col <= 1) {
        result.push(item);
        col += 2;
        if (col >= 3) col = 0;
      } else {
        deferredWide.push(item);
      }
    } else {
      result.push(item);
      col = (col + 1) % 3;
      if (col === 0) {
        flushDeferred();
      }
    }
  }

  // Append any remaining wide items in order so no product is ever dropped.
  if (deferredWide.length > 0) {
    result.push(...deferredWide);
  }

  return result;
}

function getProductIcon(slug: string) {
  switch (slug) {
    case "hrms":
      return Users;
    case "connect":
      return FileText;
    case "lms":
      return GraduationCap;
    case "catering":
      return UtensilsCrossed;
    case "mini-erp":
      return Store;
    case "approval":
      return ClipboardCheck;
    case "quran-learning":
      return BookOpen;
    default:
      return Building2;
  }
}

function getAccentClasses(token: string) {
  switch (token) {
    case "violet":
      return {
        iconBox: "bg-violet-500/15 text-violet-600 dark:text-violet-300 border-violet-500/25",
        badge: "violet" as const,
      };
    case "cyan":
      return {
        iconBox: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/25",
        badge: "cyan" as const,
      };
    default:
      return {
        iconBox: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border-indigo-500/25",
        badge: "default" as const,
      };
  }
}

export function BentoCatalog({
  products,
  priceDisplayMode,
  demoGateEnabled = true,
}: BentoCatalogProps) {
  const [activeCategory, setActiveCategory] = React.useState("Semua");
  const { openDemoModal } = useDemoAccess();

  const filtered = React.useMemo(() => {
    if (activeCategory === "Semua") {
      return packBentoForThreeCols(products);
    }
    return products.filter((p) => p.category === activeCategory);
  }, [activeCategory, products]);

  // Keep tablet 2-column rows filled when total cards are odd (e.g. 7 cards -> first wide spans 2).
  const mdWideIndex =
    activeCategory === "Semua" && filtered.length % 2 === 1
      ? filtered.findIndex((p) => p.bentoSpan === "wide")
      : -1;

  const handlePointerMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mouse-x", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--mouse-y", `${e.clientY - rect.top}px`);
  };

  const handleTabClick = (cat: string, e: React.MouseEvent<HTMLButtonElement>) => {
    setActiveCategory(cat);
    e.currentTarget.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "nearest",
    });
  };

  return (
    <section id="katalog" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
      <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between xl:gap-8">
        <div className="max-w-2xl xl:max-w-xl">
          <Badge variant="default" className="mb-3">
            Katalog Sistem Terintegrasi
          </Badge>
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
            7 Produk Siap Pakai dengan <span className="text-brand-gradient">Live Demo</span>
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Seluruh demo menggunakan data dummy Bahasa Indonesia yang terisolasi aman. Eksplorasi alur kerja sebelum memesan lisensi, instalasi server, atau kustomisasi.
          </p>
        </div>

        {/* Category Filter Tabs — always single row with horizontal scroll fallback on narrow screens */}
        <div
          role="tablist"
          aria-label="Filter kategori proyek"
          className="flex w-fit max-w-full shrink-0 flex-nowrap items-center gap-1 overflow-x-auto scroll-px-2 snap-x snap-proximity rounded-xl border border-border bg-secondary/40 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={(e) => handleTabClick(cat, e)}
                className={cn(
                  "relative shrink-0 snap-start whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring sm:text-sm",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {active && (
                  <motion.span
                    aria-hidden="true"
                    layoutId="catalog-filter-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg border border-border bg-card shadow-sm"
                  />
                )}
                <span className="relative z-10">{cat}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bento Grid */}
      <motion.div
        layout
        className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
      >
        <AnimatePresence mode="popLayout">
          {filtered.map((product, idx) => {
            const Icon = getProductIcon(product.slug);
            const accent = getAccentClasses(product.accentToken);
            const visiblePriced = product.pricingPackages.filter(
              (pkg) => pkg.isPriceVisible && pkg.priceIdr > 0
            );
            const lowestPrice =
              visiblePriced.length > 0
                ? Math.min(...visiblePriced.map((pkg) => pkg.priceIdr))
                : null;
            const showNumericPrice =
              priceDisplayMode !== "CONTACT_FOR_PRICE" && lowestPrice !== null;

            const isWide =
              activeCategory === "Semua" && product.bentoSpan === "wide";
            const isMdWide = mdWideIndex === idx;

            return (
              <motion.article
                key={product.id}
                layout
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.35, delay: Math.min(idx * 0.04, 0.25) }}
                onMouseMove={handlePointerMove}
                className={cn(
                  "bento-card group flex flex-col justify-between rounded-2xl p-6",
                  isMdWide && "md:col-span-2",
                  isWide && "lg:col-span-2"
                )}
              >
                <div className="relative z-10">
                  <div className="flex items-start justify-between gap-4">
                    <div
                      className={cn(
                        "flex h-11 w-11 items-center justify-center rounded-xl border",
                        accent.iconBox
                      )}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <Badge variant={accent.badge}>{product.category}</Badge>
                      {product.demoEnabled && (
                        <Badge variant="outline" className="font-mono text-[10px]">
                          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" aria-hidden="true" />
                          Sandbox
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="mt-5">
                    <h3 className="font-display text-lg font-bold leading-snug text-foreground sm:text-xl">
                      <Link
                        href={`/products/${product.slug}`}
                        className="transition-colors hover:text-indigo-500 dark:hover:text-indigo-300"
                      >
                        {product.name}
                      </Link>
                    </h3>
                    {product.caseStudySublabel && (
                      <p className="mt-1 font-mono text-xs text-cyan-700 dark:text-cyan-400">
                        {product.caseStudySublabel}
                      </p>
                    )}
                    <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                      {product.shortSummary}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {product.techStack.slice(0, isWide ? 6 : 4).map((tech) => (
                      <span
                        key={tech}
                        className="rounded-md border border-border bg-secondary/60 px-2 py-0.5 font-mono text-[11px] text-muted-foreground"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="relative z-10 mt-6 border-t border-border/80 pt-4">
                  <div className="mb-3 flex items-baseline justify-between gap-2">
                    <span className="text-xs text-muted-foreground">
                      Est. instalasi: <strong className="text-foreground">{product.installEstimate}</strong>
                    </span>
                    <span className="font-mono text-xs font-semibold text-foreground">
                      {showNumericPrice
                        ? `Mulai ${formatRupiah(lowestPrice)}`
                        : "Hubungi untuk Harga"}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {product.demoEnabled && (
                      <Button
                        size="sm"
                        type="button"
                        className="flex-1 min-w-[120px]"
                        onClick={() =>
                          openDemoModal(
                            {
                              slug: product.slug,
                              name: product.name,
                              demoUrl: product.demoUrl,
                            },
                            demoGateEnabled
                          )
                        }
                      >
                        {product.demoUrl.startsWith("/") ? (
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        Coba Demo
                      </Button>
                    )}
                    <Button size="sm" variant="outline" asChild className="flex-1 min-w-[120px]">
                      <Link href={`/products/${product.slug}`}>
                        Detail & Paket
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </AnimatePresence>
      </motion.div>
    </section>
  );
}
