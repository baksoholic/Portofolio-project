"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Maximize2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getDemoScreenshot, type DemoScreenshotView } from "@/lib/screenshots";
import { cn } from "@/lib/utils";

export interface GalleryProduct {
  id: string;
  slug: string;
  name: string;
  category: string;
  accentToken: string;
}

interface DemoGalleryProps {
  products: GalleryProduct[];
}

function getBadgeVariant(token: string) {
  if (token === "violet") return "violet" as const;
  if (token === "cyan") return "cyan" as const;
  return "default" as const;
}

function shortLabel(name: string): string {
  const split = name.split(" — ")[0] ?? name;
  return split.replace(/\s*\(.*?\)\s*/g, "").trim();
}

export function DemoGallery({ products }: DemoGalleryProps) {
  const cardRefs = React.useRef<Array<HTMLElement | null>>([]);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [activeViewBySlug, setActiveViewBySlug] = React.useState<Record<string, number>>({});
  const [lightbox, setLightbox] = React.useState<{
    slug: string;
    name: string;
    category: string;
    views: DemoScreenshotView[];
    viewIdx: number;
  } | null>(null);

  const slides = React.useMemo(() => {
    return products
      .map((product) => {
        const meta = getDemoScreenshot(product.slug);
        if (!meta || meta.views.length === 0) return null;
        return { product, views: meta.views };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  }, [products]);

  React.useEffect(() => {
    if (slides.length === 0 || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length === 0) return;
        const idxAttr = visible[0].target.getAttribute("data-card-index");
        const parsed = idxAttr !== null ? Number(idxAttr) : NaN;
        if (!Number.isNaN(parsed)) {
          setActiveIndex(parsed);
        }
      },
      {
        rootMargin: "-25% 0px -45% 0px",
        threshold: [0.1, 0.25, 0.5, 0.75],
      }
    );

    cardRefs.current.forEach((node) => {
      if (node) observer.observe(node);
    });

    return () => observer.disconnect();
  }, [slides.length]);

  const jumpToCard = (idx: number) => {
    const el = cardRefs.current[idx];
    if (!el) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({
      behavior: prefersReduced ? "auto" : "smooth",
      block: "start",
    });
  };

  if (slides.length === 0) return null;

  const currentLightboxView = lightbox ? lightbox.views[lightbox.viewIdx] ?? lightbox.views[0] : null;

  return (
    <section
      id="galeri"
      aria-label="Galeri tangkapan layar aplikasi"
      className="border-t border-border/60 bg-background py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Sticky Left Column: Section Intro + Active Card Index */}
          <div className="lg:col-span-4 lg:sticky lg:top-24 lg:self-start">
            <Badge variant="cyan" className="mb-3">
              Pratinjau Antarmuka
            </Badge>
            <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
              Tampilan Nyata <span className="text-brand-gradient">Setiap Aplikasi</span>
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Gulir untuk meninjau dashboard dan halaman operasional utama dari seluruh sistem. Pilih tab pada kartu untuk berpindah antar tampilan modul.
            </p>

            {/* Desktop Vertical Index */}
            <nav
              aria-label="Daftar aplikasi pada galeri"
              className="mt-8 hidden space-y-1 border-l border-border lg:block"
            >
              {slides.map(({ product }, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => jumpToCard(idx)}
                    aria-current={isActive ? "true" : undefined}
                    className={cn(
                      "relative -ml-px flex w-full items-center gap-3 border-l-2 py-2 pl-4 pr-2 text-left text-sm transition-colors",
                      isActive
                        ? "border-indigo-500 font-semibold text-foreground"
                        : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
                    )}
                  >
                    <span
                      className={cn(
                        "font-mono text-xs tabular-nums",
                        isActive ? "text-cyan-600 dark:text-cyan-400" : "text-muted-foreground/70"
                      )}
                    >
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="truncate">{shortLabel(product.name)}</span>
                  </button>
                );
              })}
            </nav>

            {/* Mobile Counter */}
            <div className="mt-4 flex items-center gap-2 lg:hidden">
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {String(activeIndex + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
              </span>
              <span className="text-xs font-medium text-foreground truncate">
                {shortLabel(slides[activeIndex]?.product.name ?? "")}
              </span>
            </div>
          </div>

          {/* Right Column: Sticky Stacking Cards */}
          <div className="lg:col-span-8">
            <div className="flex flex-col">
              {slides.map(({ product, views }, idx) => {
                const isLast = idx === slides.length - 1;
                const isActive = idx === activeIndex;
                const topOffsetPx = 76 + Math.min(idx, 6) * 10;
                const viewIdx = activeViewBySlug[product.slug] ?? 0;
                const currentView = views[viewIdx] ?? views[0];

                return (
                  <article
                    key={product.id}
                    ref={(node) => {
                      cardRefs.current[idx] = node;
                    }}
                    data-card-index={idx}
                    style={{
                      top: `${topOffsetPx}px`,
                      zIndex: idx + 1,
                    }}
                    className={cn(
                      "sticky-stack-card sticky scroll-mt-24 overflow-hidden rounded-2xl border bg-card shadow-lg",
                      !isLast && "mb-10 lg:mb-16",
                      isActive
                        ? "border-indigo-500/45 shadow-2xl shadow-indigo-500/10"
                        : "border-border shadow-black/10"
                    )}
                  >
                    {/* Minimal Header Bar (No URL / No Demo Link) */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/50 px-4 py-2.5 sm:px-5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono text-xs font-semibold text-cyan-700 dark:text-cyan-400 tabular-nums shrink-0">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <h3 className="font-display text-sm font-bold text-foreground truncate sm:text-base">
                          {product.name}
                        </h3>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {views.length > 1 ? (
                          <div
                            role="tablist"
                            aria-label={`Tampilan modul ${product.name}`}
                            className="inline-flex items-center rounded-lg border border-border bg-background/80 p-0.5"
                          >
                            {views.map((v, vIdx) => {
                              const selected = vIdx === viewIdx;
                              return (
                                <button
                                  key={v.id}
                                  type="button"
                                  role="tab"
                                  aria-selected={selected}
                                  onClick={() =>
                                    setActiveViewBySlug((prev) => ({
                                      ...prev,
                                      [product.slug]: vIdx,
                                    }))
                                  }
                                  className={cn(
                                    "whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors",
                                    selected
                                      ? "bg-indigo-600 text-white shadow-sm"
                                      : "text-muted-foreground hover:text-foreground"
                                  )}
                                >
                                  {v.label}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <Badge variant="outline" className="hidden sm:inline-flex font-mono text-[10px]">
                            {currentView.label}
                          </Badge>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            setLightbox({
                              slug: product.slug,
                              name: product.name,
                              category: product.category,
                              views,
                              viewIdx,
                            })
                          }
                          aria-label={`Perbesar tangkapan layar ${product.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background/80 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                        >
                          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* Screenshot Surface (16:10 exact match to 1280x800 WebP) */}
                    <button
                      type="button"
                      onClick={() =>
                        setLightbox({
                          slug: product.slug,
                          name: product.name,
                          category: product.category,
                          views,
                          viewIdx,
                        })
                      }
                      aria-label={`Lihat pratinjau penuh ${product.name} — ${currentView.label}`}
                      className="group relative block aspect-[16/10] w-full overflow-hidden bg-zinc-950 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
                    >
                      <Image
                        key={currentView.src}
                        src={currentView.src}
                        alt={`Tangkapan layar ${product.name} (${currentView.label})`}
                        width={1280}
                        height={800}
                        priority={idx === 0 && viewIdx === 0}
                        className="block h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                      />
                      <span
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/50 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                        aria-hidden="true"
                      />
                      <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-zinc-950/75 px-2.5 py-1 text-[11px] font-medium text-white opacity-0 backdrop-blur-sm transition-opacity duration-200 group-hover:opacity-100">
                        <Maximize2 className="h-3 w-3" aria-hidden="true" />
                        Perbesar
                      </span>
                    </button>

                    {/* Clean Footer Caption (No Demo Link) */}
                    <div className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                      <div className="min-w-0">
                        <div className="mb-1 flex items-center gap-2">
                          <Badge variant={getBadgeVariant(product.accentToken)}>
                            {product.category}
                          </Badge>
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {currentView.label}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                          {currentView.caption}
                        </p>
                      </div>

                      <Button size="sm" variant="outline" asChild className="shrink-0 self-start sm:self-center">
                        <Link href={`/products/${product.slug}`}>
                          Detail Produk
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen Screenshot Lightbox (No Demo Link) */}
      <Dialog open={lightbox !== null} onOpenChange={(open) => !open && setLightbox(null)}>
        <DialogContent className="max-w-5xl p-4 sm:p-6">
          {lightbox && currentLightboxView && (
            <>
              <DialogHeader className="pr-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <DialogTitle className="font-display text-lg sm:text-xl">
                      {lightbox.name}
                    </DialogTitle>
                    <DialogDescription className="mt-1 flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                      <span>{lightbox.category}</span>
                      <span aria-hidden="true">•</span>
                      <span>{currentLightboxView.label}</span>
                    </DialogDescription>
                  </div>

                  {lightbox.views.length > 1 && (
                    <div
                      role="tablist"
                      aria-label="Pilih tampilan layar penuh"
                      className="inline-flex items-center rounded-lg border border-border bg-secondary/60 p-0.5"
                    >
                      {lightbox.views.map((v, vIdx) => {
                        const selected = vIdx === lightbox.viewIdx;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            onClick={() =>
                              setLightbox((prev) => (prev ? { ...prev, viewIdx: vIdx } : prev))
                            }
                            className={cn(
                              "whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors",
                              selected
                                ? "bg-indigo-600 text-white shadow-sm"
                                : "text-muted-foreground hover:text-foreground"
                            )}
                          >
                            {v.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </DialogHeader>
              <div className="mt-2 overflow-hidden rounded-xl border border-border bg-zinc-950">
                <Image
                  key={currentLightboxView.src}
                  src={currentLightboxView.src}
                  alt={`Tangkapan layar penuh ${lightbox.name} (${currentLightboxView.label})`}
                  width={1280}
                  height={800}
                  className="block aspect-[16/10] w-full object-cover object-top"
                />
              </div>
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {currentLightboxView.caption}
                </p>
                <Button size="sm" variant="outline" asChild className="shrink-0 self-start sm:self-center">
                  <Link href={`/products/${lightbox.slug}`} onClick={() => setLightbox(null)}>
                    Lihat Detail Produk
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
