"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Maximize2,
  Play,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDemoAccess } from "@/components/providers/demo-access-provider";
import { getDemoScreenshot, getDisplayHost } from "@/lib/screenshots";
import { cn } from "@/lib/utils";

export interface GalleryProduct {
  id: string;
  slug: string;
  name: string;
  category: string;
  shortSummary: string;
  accentToken: string;
  demoEnabled: boolean;
  demoUrl: string;
}

interface DemoGalleryProps {
  products: GalleryProduct[];
  domain: string;
  demoGateEnabled?: boolean;
}

function getBadgeVariant(token: string) {
  if (token === "violet") return "violet" as const;
  if (token === "cyan") return "cyan" as const;
  return "default" as const;
}

export function DemoGallery({
  products,
  domain,
  demoGateEnabled = true,
}: DemoGalleryProps) {
  const { openDemoModal } = useDemoAccess();
  const trackRef = React.useRef<HTMLDivElement | null>(null);
  const slideRefs = React.useRef<Array<HTMLDivElement | null>>([]);
  const pendingTargetRef = React.useRef<number | null>(null);
  const settledIndexRef = React.useRef<number>(0);
  const rafRef = React.useRef<number | null>(null);
  const settleTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const [activeIndex, setActiveIndex] = React.useState(0);
  const [announcement, setAnnouncement] = React.useState("");
  const [lightboxItem, setLightboxItem] = React.useState<{
    name: string;
    host: string;
    src: string;
    caption: string;
    slug: string;
    demoUrl: string;
    demoEnabled: boolean;
  } | null>(null);

  const slides = React.useMemo(() => {
    return products
      .map((product) => {
        const shot = getDemoScreenshot(product.slug);
        if (!shot) return null;
        return {
          product,
          shot,
          host: getDisplayHost(product.demoUrl, domain),
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  }, [domain, products]);

  const computeNearestIndex = React.useCallback((): number => {
    const track = trackRef.current;
    if (!track || slides.length === 0) return 0;
    const trackCenter = track.scrollLeft + track.clientWidth / 2;
    let nearestIdx = 0;
    let nearestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < slides.length; i++) {
      const el = slideRefs.current[i];
      if (!el) continue;
      const elCenter = el.offsetLeft + el.offsetWidth / 2;
      const dist = Math.abs(elCenter - trackCenter);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestIdx = i;
      }
    }
    return nearestIdx;
  }, [slides.length]);

  const scrollToSlide = React.useCallback(
    (targetIdx: number) => {
      const track = trackRef.current;
      const el = slideRefs.current[targetIdx];
      if (!track || !el) return;

      const clamped = ((targetIdx % slides.length) + slides.length) % slides.length;
      pendingTargetRef.current = clamped;
      setActiveIndex(clamped);

      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const targetLeft = Math.max(
        0,
        el.offsetLeft - (track.clientWidth - el.offsetWidth) / 2
      );

      track.scrollTo({
        left: targetLeft,
        behavior: prefersReduced ? "auto" : "smooth",
      });
    },
    [slides.length]
  );

  const handlePrev = () => {
    const base = pendingTargetRef.current ?? activeIndex;
    const nextIdx = (base - 1 + slides.length) % slides.length;
    scrollToSlide(nextIdx);
  };

  const handleNext = () => {
    const base = pendingTargetRef.current ?? activeIndex;
    const nextIdx = (base + 1) % slides.length;
    scrollToSlide(nextIdx);
  };

  React.useEffect(() => {
    const track = trackRef.current;
    if (!track || slides.length === 0) return;

    const handleSettled = () => {
      const idx = pendingTargetRef.current ?? computeNearestIndex();
      pendingTargetRef.current = null;
      setActiveIndex(idx);
      if (idx !== settledIndexRef.current) {
        settledIndexRef.current = idx;
        const item = slides[idx];
        if (item) {
          setAnnouncement(`Slide ${idx + 1} dari ${slides.length}: ${item.product.name}`);
        }
      }
    };

    const onScroll = () => {
      if (pendingTargetRef.current === null && rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = null;
          const idx = computeNearestIndex();
          setActiveIndex((prev) => (prev === idx ? prev : idx));
        });
      }

      if (!("onscrollend" in window)) {
        if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
        settleTimerRef.current = setTimeout(handleSettled, 140);
      }
    };

    const onScrollEnd = () => {
      handleSettled();
    };

    track.addEventListener("scroll", onScroll, { passive: true });
    if ("onscrollend" in window) {
      track.addEventListener("scrollend", onScrollEnd);
    }

    return () => {
      track.removeEventListener("scroll", onScroll);
      if ("onscrollend" in window) {
        track.removeEventListener("scrollend", onScrollEnd);
      }
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
    };
  }, [computeNearestIndex, slides]);

  if (slides.length === 0) return null;

  return (
    <section
      id="galeri"
      aria-roledescription="carousel"
      aria-label="Galeri tangkapan layar aplikasi demo"
      className="border-t border-border/60 bg-background py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <Badge variant="cyan" className="mb-3">
              Pratinjau Antarmuka Asli
            </Badge>
            <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
              Lihat Langsung <span className="text-brand-gradient">Setiap Aplikasi</span>
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Geser ke samping atau gunakan tombol navigasi untuk meninjau tangkapan layar langsung dari seluruh aplikasi demo sebelum mencoba sandbox.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="mr-1 font-mono text-xs text-muted-foreground tabular-nums">
              {String(activeIndex + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={handlePrev}
              aria-label="Tampilan sebelumnya"
              className="h-10 w-10 rounded-full touch-manipulation"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={handleNext}
              aria-label="Tampilan berikutnya"
              className="h-10 w-10 rounded-full touch-manipulation"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>

      {/* Scroll-Snap Track */}
      <div className="relative mt-8">
        <div
          ref={trackRef}
          tabIndex={0}
          role="group"
          aria-label="Daftar tangkapan layar aplikasi demo"
          className="demo-gallery-track flex gap-4 overflow-x-auto px-4 pb-4 pt-2 sm:gap-6 sm:px-[max(1.5rem,calc((100%-80rem)/2+2rem))] lg:px-[max(2rem,calc((100%-80rem)/2+2rem))]"
        >
          {slides.map(({ product, shot, host }, idx) => {
            const isActive = idx === activeIndex;
            return (
              <div
                key={product.id}
                ref={(node) => {
                  slideRefs.current[idx] = node;
                }}
                role="group"
                aria-roledescription="slide"
                aria-label={`${idx + 1} dari ${slides.length}: ${product.name}`}
                data-active={isActive ? "true" : "false"}
                className="demo-gallery-slide shrink-0 basis-[90%] sm:basis-[80%] lg:basis-[72%] xl:basis-[68%] max-w-[900px]"
              >
                <article
                  className={cn(
                    "demo-gallery-card flex h-full flex-col overflow-hidden rounded-2xl border bg-card",
                    isActive
                      ? "border-indigo-500/45 shadow-xl shadow-indigo-500/10"
                      : "border-border shadow-md"
                  )}
                >
                  {/* Browser Chrome Header */}
                  <div className="flex items-center justify-between gap-3 border-b border-border bg-secondary/50 px-4 py-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                        <span className="h-2.5 w-2.5 rounded-full bg-rose-400/75" />
                        <span className="h-2.5 w-2.5 rounded-full bg-amber-400/75" />
                        <span className="h-2.5 w-2.5 rounded-full bg-cyan-400/75" />
                      </span>
                      <span className="ml-1 truncate rounded-md border border-border bg-background/80 px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                        {host}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="outline" className="hidden sm:inline-flex font-mono text-[10px]">
                        {shot.viewLabel}
                      </Badge>
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxItem({
                            name: product.name,
                            host,
                            src: shot.src,
                            caption: shot.caption,
                            slug: product.slug,
                            demoUrl: product.demoUrl,
                            demoEnabled: product.demoEnabled,
                          })
                        }
                        aria-label={`Perbesar tangkapan layar ${product.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background/80 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                      >
                        <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Screenshot Viewport (exact 16:10 match to 1280x800 WebP) */}
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxItem({
                        name: product.name,
                        host,
                        src: shot.src,
                        caption: shot.caption,
                        slug: product.slug,
                        demoUrl: product.demoUrl,
                        demoEnabled: product.demoEnabled,
                      })
                    }
                    className="group relative block aspect-[16/10] w-full overflow-hidden bg-zinc-950 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
                    aria-label={`Lihat pratinjau penuh ${product.name}`}
                  >
                    <Image
                      src={shot.src}
                      alt={`Tangkapan layar ${product.name}`}
                      width={1280}
                      height={800}
                      priority={idx === 0}
                      loading={idx < 2 ? "eager" : "lazy"}
                      className="block h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    />
                    <span
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/50 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                      aria-hidden="true"
                    />
                    <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-zinc-950/75 px-2.5 py-1 text-[11px] font-medium text-white opacity-0 backdrop-blur-sm transition-opacity duration-200 group-hover:opacity-100">
                      <Maximize2 className="h-3 w-3" aria-hidden="true" />
                      Perbesar
                    </span>
                  </button>

                  {/* Slide Caption & Actions */}
                  <div className="flex flex-1 flex-col justify-between gap-4 p-5 sm:flex-row sm:items-end sm:p-6">
                    <div className="min-w-0 max-w-xl">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <Badge variant={getBadgeVariant(product.accentToken)}>
                          {product.category}
                        </Badge>
                        {product.demoEnabled && (
                          <Badge variant="outline" className="font-mono text-[10px]">
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-cyan-400"
                              aria-hidden="true"
                            />
                            Live Sandbox
                          </Badge>
                        )}
                      </div>
                      <h3 className="font-display text-lg font-bold leading-snug text-foreground sm:text-xl">
                        {product.name}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                        {shot.caption}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {product.demoEnabled && (
                        <Button
                          size="sm"
                          type="button"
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
                      <Button size="sm" variant="outline" asChild>
                        <Link href={`/products/${product.slug}`}>
                          Detail
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live region for settled slide changes (empty on mount) */}
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      {/* Accessible Marker Controls (min 28x28 target area, shape + color active state) */}
      <nav
        aria-label="Pilih tangkapan layar aplikasi"
        className="mx-auto mt-4 flex max-w-7xl flex-wrap items-center justify-center gap-1 px-4"
      >
        {slides.map(({ product }, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={product.id}
              type="button"
              onClick={() => scrollToSlide(idx)}
              aria-current={isActive ? "true" : undefined}
              aria-label={`Tampilkan ${product.name} (${idx + 1} dari ${slides.length})`}
              className="group flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 touch-manipulation focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span
                className={cn(
                  "block h-2 rounded-full transition-all duration-200 motion-reduce:transition-none",
                  isActive
                    ? "w-8 border border-indigo-400/60 bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500"
                    : "w-2 border border-muted-foreground/50 bg-muted-foreground/30 group-hover:bg-muted-foreground/60"
                )}
              />
            </button>
          );
        })}
      </nav>

      {/* Fullscreen Screenshot Lightbox */}
      <Dialog open={lightboxItem !== null} onOpenChange={(open) => !open && setLightboxItem(null)}>
        <DialogContent className="max-w-5xl p-4 sm:p-6">
          {lightboxItem && (
            <>
              <DialogHeader className="pr-8">
                <DialogTitle className="font-display text-lg sm:text-xl">
                  {lightboxItem.name}
                </DialogTitle>
                <DialogDescription className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                  <span className="font-mono text-cyan-700 dark:text-cyan-400">
                    {lightboxItem.host}
                  </span>
                  <span aria-hidden="true">•</span>
                  <span>{lightboxItem.caption}</span>
                </DialogDescription>
              </DialogHeader>
              <div className="mt-2 overflow-hidden rounded-xl border border-border bg-zinc-950">
                <Image
                  src={lightboxItem.src}
                  alt={`Tangkapan layar penuh ${lightboxItem.name}`}
                  width={1280}
                  height={800}
                  className="block aspect-[16/10] w-full object-cover object-top"
                />
              </div>
              <div className="mt-3 flex flex-wrap justify-end gap-2">
                <Button size="sm" variant="outline" asChild>
                  <Link href={`/products/${lightboxItem.slug}`} onClick={() => setLightboxItem(null)}>
                    Detail & Paket
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
                {lightboxItem.demoEnabled && (
                  <Button
                    size="sm"
                    type="button"
                    onClick={() => {
                      const target = lightboxItem;
                      setLightboxItem(null);
                      openDemoModal(
                        {
                          slug: target.slug,
                          name: target.name,
                          demoUrl: target.demoUrl,
                        },
                        demoGateEnabled
                      );
                    }}
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    Buka Live Demo
                  </Button>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
