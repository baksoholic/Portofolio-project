"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Plus, ShoppingCart, Sparkles, ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCart } from "@/components/providers/cart-provider";
import { cn, formatRupiah, PACKAGE_TYPE_LABELS } from "@/lib/utils";

interface PkgItem {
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

interface ProductPackagesClientProps {
  productId: string;
  productSlug: string;
  productName: string;
  packages: PkgItem[];
  addons: PkgItem[];
  priceDisplayMode: "SHOW_PRICE" | "CONTACT_FOR_PRICE" | "AUTO";
}

export function ProductPackagesClient({
  productId,
  productSlug,
  productName,
  packages,
  addons,
  priceDisplayMode,
}: ProductPackagesClientProps) {
  const { addItem } = useCart();

  const renderCard = (pkg: PkgItem, isAddon = false) => {
    const hidePrice =
      priceDisplayMode === "CONTACT_FOR_PRICE" ||
      !pkg.isPriceVisible ||
      pkg.priceIdr <= 0;

    return (
      <div
        key={pkg.id}
        className={cn(
          "flex flex-col justify-between rounded-2xl border bg-card p-5",
          pkg.isRecommended && !isAddon
            ? "border-indigo-500/60 shadow-lg shadow-indigo-500/10"
            : "border-border"
        )}
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant={pkg.isRecommended && !isAddon ? "default" : "outline"}>
              {pkg.isRecommended && !isAddon && <Sparkles className="h-3 w-3" aria-hidden="true" />}
              {PACKAGE_TYPE_LABELS[pkg.type] || pkg.type}
            </Badge>
            <span className="font-mono text-[11px] text-muted-foreground">
              {pkg.deliveryEstimate}
            </span>
          </div>

          <h3 className="mt-3 font-display text-lg font-bold text-foreground">{pkg.name}</h3>
          <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{pkg.description}</p>

          <div className="mt-4 rounded-xl border border-border bg-background/70 px-4 py-3">
            {hidePrice ? (
              <div>
                <p className="font-display text-base font-bold text-cyan-700 dark:text-cyan-300">
                  Hubungi untuk Harga
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Dapat diatur kapan saja lewat /admin/pricing
                </p>
              </div>
            ) : (
              <div>
                {pkg.compareAtPrice && pkg.compareAtPrice > pkg.priceIdr && (
                  <p className="font-mono text-xs text-muted-foreground line-through">
                    {formatRupiah(pkg.compareAtPrice)}
                  </p>
                )}
                <p className="font-mono text-xl font-bold text-foreground">
                  {formatRupiah(pkg.priceIdr)}
                </p>
              </div>
            )}
          </div>

          <ul className="mt-4 space-y-2 text-xs sm:text-sm text-muted-foreground">
            {pkg.benefits.map((b) => (
              <li key={b} className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
                <span>{b}</span>
              </li>
            ))}
          </ul>
        </div>

        <Button
          variant={pkg.isRecommended && !isAddon ? "default" : "secondary"}
          className="mt-5 w-full"
          onClick={() =>
            addItem({
              packageId: pkg.id,
              productId: isAddon ? null : productId,
              productSlug: isAddon ? null : productSlug,
              productName: isAddon ? "Layanan Add-on Educatech" : productName,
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
              Tambah ke Permintaan
            </>
          ) : (
            <>
              <ShoppingCart className="h-4 w-4" aria-hidden="true" />
              Tambah ke Pesanan
            </>
          )}
        </Button>
      </div>
    );
  };

  return (
    <div className="space-y-10">
      <div>
        <div className="flex items-center justify-between gap-4 mb-5">
          <h2 className="font-display text-xl font-bold text-foreground sm:text-2xl">
            Pilihan Paket Produk
          </h2>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/checkout">
              Ke Checkout <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        {packages.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            Belum ada paket harga khusus untuk produk ini. Tambahkan dari panel{" "}
            <Link href="/admin/pricing" className="text-indigo-500 underline">
              /admin/pricing
            </Link>
            .
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {packages.map((pkg) => renderCard(pkg, false))}
          </div>
        )}
      </div>

      {addons.length > 0 && (
        <div>
          <h2 className="font-display text-xl font-bold text-foreground mb-4">
            Add-on Layanan Tambahan
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {addons.map((addon) => renderCard(addon, true))}
          </div>
        </div>
      )}
    </div>
  );
}
