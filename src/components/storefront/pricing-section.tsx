"use client";

import * as React from "react";
import { motion } from "motion/react";
import { Check, Plus, ShoppingCart, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCart } from "@/components/providers/cart-provider";
import { cn, formatRupiah, PACKAGE_TYPE_LABELS } from "@/lib/utils";

export interface GlobalPackageItem {
  id: string;
  name: string;
  type: string;
  description: string;
  priceIdr: number;
  compareAtPrice: number | null;
  isPriceVisible: boolean;
  deliveryEstimate: string;
  benefits: string[];
  isRecommended: boolean;
}

interface PricingSectionProps {
  packages: GlobalPackageItem[];
  priceDisplayMode: "SHOW_PRICE" | "CONTACT_FOR_PRICE" | "AUTO";
}

export function PricingSection({ packages, priceDisplayMode }: PricingSectionProps) {
  const { addItem } = useCart();
  const [tab, setTab] = React.useState<"PRIMARY" | "ADDON">("PRIMARY");

  const primaryPackages = packages.filter((p) => p.type !== "ADDON");
  const addonPackages = packages.filter((p) => p.type === "ADDON");
  const shown = tab === "PRIMARY" ? primaryPackages : addonPackages;

  return (
    <section id="layanan" className="border-t border-border/60 bg-secondary/20 py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <Badge variant="violet" className="mb-3">
              Skema Layanan Fleksibel
            </Badge>
            <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
              Paket Lisensi, Instalasi & Kustomisasi
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Seluruh harga dan visibilitas paket dikelola secara dinamis dari panel CMS admin. Tambahkan ke keranjang untuk checkout langsung atau kirim permintaan penawaran.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Jenis paket layanan"
            className="inline-flex rounded-xl border border-border bg-card p-1"
          >
            {[
              { id: "PRIMARY" as const, label: "Paket Utama" },
              { id: "ADDON" as const, label: `Add-on (${addonPackages.length})` },
            ].map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={cn(
                    "relative rounded-lg px-4 py-2 text-sm font-medium transition-colors",
                    active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="pricing-tab-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-secondary border border-border"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          className={cn(
            "mt-10 grid gap-5",
            tab === "PRIMARY"
              ? "grid-cols-1 lg:grid-cols-3"
              : "grid-cols-1 md:grid-cols-2"
          )}
        >
          {shown.map((pkg, idx) => {
            const hidePrice =
              priceDisplayMode === "CONTACT_FOR_PRICE" ||
              !pkg.isPriceVisible ||
              pkg.priceIdr <= 0;

            return (
              <motion.div
                key={pkg.id}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.35, delay: idx * 0.06 }}
                className={cn(
                  "relative flex flex-col justify-between rounded-2xl border bg-card p-6 sm:p-7",
                  pkg.isRecommended
                    ? "border-indigo-500/60 shadow-lg shadow-indigo-500/10"
                    : "border-border"
                )}
              >
                {pkg.isRecommended && (
                  <div className="mb-4">
                    <Badge variant="default" className="px-3 py-1">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      Paling Direkomendasikan
                    </Badge>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline">
                      {PACKAGE_TYPE_LABELS[pkg.type] || pkg.type}
                    </Badge>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {pkg.deliveryEstimate}
                    </span>
                  </div>

                  <h3 className="mt-4 font-display text-xl font-bold text-foreground">
                    {pkg.name}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {pkg.description}
                  </p>

                  <div className="mt-6 rounded-xl border border-border bg-background/60 px-4 py-3.5">
                    {hidePrice ? (
                      <div>
                        <p className="font-display text-lg font-bold text-cyan-700 dark:text-cyan-300">
                          Hubungi untuk Harga
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Harga dapat diatur kapan saja di panel /admin/pricing
                        </p>
                      </div>
                    ) : (
                      <div>
                        {pkg.compareAtPrice && pkg.compareAtPrice > pkg.priceIdr && (
                          <p className="font-mono text-xs text-muted-foreground line-through">
                            {formatRupiah(pkg.compareAtPrice)}
                          </p>
                        )}
                        <p className="font-mono text-2xl font-bold text-foreground">
                          {formatRupiah(pkg.priceIdr)}
                        </p>
                      </div>
                    )}
                  </div>

                  <ul className="mt-6 space-y-2.5 text-sm">
                    {pkg.benefits.map((b) => (
                      <li key={b} className="flex items-start gap-2.5 text-muted-foreground">
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400"
                          aria-hidden="true"
                        />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  size="lg"
                  variant={pkg.isRecommended ? "default" : "secondary"}
                  className="mt-8 w-full"
                  onClick={() =>
                    addItem({
                      packageId: pkg.id,
                      productId: null,
                      productSlug: null,
                      productName: "Layanan Umum Educatech",
                      packageName: pkg.name,
                      packageType: pkg.type,
                      priceIdr: pkg.priceIdr,
                      isPriceVisible: !hidePrice,
                    })
                  }
                >
                  {hidePrice ? (
                    <>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Minta Penawaran
                    </>
                  ) : (
                    <>
                      <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                      Pilih Paket
                    </>
                  )}
                </Button>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
