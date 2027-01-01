"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useCart } from "@/components/providers/cart-provider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatRupiah, PACKAGE_TYPE_LABELS } from "@/lib/utils";

export function CartDrawer() {
  const {
    items,
    isOpen,
    setIsOpen,
    removeItem,
    updateQuantity,
    subtotalIdr,
    hasCustomQuote,
  } = useCart();

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetContent side="right" className="flex flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border px-6 py-5">
          <SheetTitle className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-indigo-500" aria-hidden="true" />
            Keranjang Pesanan
          </SheetTitle>
          <SheetDescription>
            Harga final akan selalu dihitung ulang dari server saat checkout.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-secondary/50 text-muted-foreground">
                <ShoppingBag className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="font-display text-base font-semibold text-foreground">
                Keranjang masih kosong
              </p>
              <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                Pilih paket lisensi, jasa instalasi, atau kustomisasi dari katalog sistem.
              </p>
              <Button variant="secondary" className="mt-6" onClick={() => setIsOpen(false)} asChild>
                <Link href="/#katalog">Jelajahi Katalog</Link>
              </Button>
            </div>
          ) : (
            <ul className="space-y-3" aria-label="Daftar item pesanan">
              <AnimatePresence initial={false}>
                {items.map((item) => {
                  const isQuote = !item.isPriceVisible || item.priceIdr <= 0;
                  return (
                    <motion.li
                      key={item.packageId}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 24 }}
                      transition={{ duration: 0.2 }}
                      className="rounded-xl border border-border bg-background/60 p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Badge variant="default" className="mb-1.5 text-[10px]">
                            {PACKAGE_TYPE_LABELS[item.packageType] || item.packageType}
                          </Badge>
                          <p className="font-medium text-sm text-foreground leading-snug">
                            {item.packageName}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">
                            {item.productName}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.packageId)}
                          aria-label={`Hapus ${item.packageName}`}
                          className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-rose-500/10 hover:text-rose-500"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-3">
                        <div className="inline-flex items-center rounded-lg border border-border bg-card">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.packageId, item.quantity - 1)}
                            aria-label={`Kurangi jumlah ${item.packageName}`}
                            className="flex h-8 w-8 items-center justify-center text-muted-foreground hover:text-foreground"
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <span className="w-8 text-center font-mono text-xs font-semibold">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.packageId, item.quantity + 1)}
                            aria-label={`Tambah jumlah ${item.packageName}`}
                            className="flex h-8 w-8 items-center justify-center text-muted-foreground hover:text-foreground"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="text-right font-mono text-sm font-semibold text-foreground">
                          {isQuote ? (
                            <span className="text-cyan-600 dark:text-cyan-300 text-xs">
                              Penawaran Khusus
                            </span>
                          ) : (
                            formatRupiah(item.priceIdr * item.quantity)
                          )}
                        </div>
                      </div>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-border bg-background/80 px-6 py-5 space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Estimasi Subtotal</span>
                <span className="font-mono text-base font-bold text-foreground">
                  {subtotalIdr > 0 ? formatRupiah(subtotalIdr) : "Menunggu Penawaran"}
                </span>
              </div>
              {hasCustomQuote && (
                <p className="text-xs text-cyan-600 dark:text-cyan-300">
                  * Termasuk item dengan harga penawaran khusus — rincian biaya dikirim lewat email/WhatsApp.
                </p>
              )}
            </div>

            <Button size="lg" className="w-full" onClick={() => setIsOpen(false)} asChild>
              <Link href="/checkout">
                Lanjut ke Checkout
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
