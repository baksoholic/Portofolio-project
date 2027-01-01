"use client";

import * as React from "react";
import { toast } from "sonner";
import { ShoppingCart, BookOpen, Trash2, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DemoSwitcherDock } from "@/components/demo/demo-switcher-dock";
import { INITIAL_ERP, createSandboxStore } from "@/components/demo/demo-data";
import { formatRupiah } from "@/lib/utils";

export function MiniErpDemo({ brandName }: { brandName: string }) {
  const sandbox = React.useMemo(() => createSandboxStore("mini-erp", INITIAL_ERP), []);
  const [state, setState] = React.useState(INITIAL_ERP);
  const [cart, setCart] = React.useState<Array<{ id: string; nama: string; harga: number; qty: number }>>([]);

  React.useEffect(() => {
    setState(sandbox.read());
  }, [sandbox]);

  const update = (next: typeof INITIAL_ERP) => {
    setState(next);
    sandbox.write(next);
  };

  const handleReset = () => {
    setState(sandbox.reset());
    setCart([]);
    toast.success("Data demo Mini-ERP berhasil di-reset.");
  };

  const addToPos = (p: (typeof INITIAL_ERP.products)[number]) => {
    if (p.stok <= 0) return;
    setCart((prev) => {
      const found = prev.find((i) => i.id === p.id);
      if (found) {
        return prev.map((i) => (i.id === p.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { id: p.id, nama: p.nama, harga: p.harga, qty: 1 }];
    });
  };

  const cartTotal = cart.reduce((s, i) => s + i.harga * i.qty, 0);

  const checkoutPos = () => {
    if (cart.length === 0) return;
    const nextProducts = state.products.map((p) => {
      const bought = cart.find((c) => c.id === p.id);
      return bought ? { ...p, stok: Math.max(0, p.stok - bought.qty) } : p;
    });
    const nextJournals = [
      {
        id: `j-${Date.now()}`,
        tanggal: "Hari ini",
        keterangan: `Penjualan POS (${cart.map((c) => `${c.nama} x${c.qty}`).join(", ")})`,
        unit: "MART",
        debitAkun: "1101 Kas / QRIS",
        kreditAkun: "4101 Pendapatan Retail",
        nominal: cartTotal,
      },
      ...state.journals,
    ];
    update({ products: nextProducts, journals: nextJournals });
    setCart([]);
    toast.success("Transaksi POS berhasil & jurnal double-entry otomatis tercatat!");
  };

  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="border-b border-border bg-card/70 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Badge variant="default">LIVE DEMO SANDBOX</Badge>
            <h1 className="mt-2 font-display text-2xl font-bold text-foreground">
              Mini-ERP — POS Kasir, Multi-Unit & Akuntansi Double-Entry
            </h1>
          </div>
          <p className="text-xs text-muted-foreground font-mono">/demo/mini-erp</p>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Tabs defaultValue="pos">
          <TabsList>
            <TabsTrigger value="pos"><ShoppingCart className="h-4 w-4 mr-1.5" /> POS Kasir</TabsTrigger>
            <TabsTrigger value="ledger"><BookOpen className="h-4 w-4 mr-1.5" /> Jurnal Otomatis ({state.journals.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="pos" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {state.products.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addToPos(p)}
                  disabled={p.stok <= 0}
                  className="text-left rounded-2xl border border-border bg-card p-4 transition hover:border-indigo-500/50 disabled:opacity-50"
                >
                  <div className="flex justify-between text-[11px] font-mono text-muted-foreground">
                    <span>{p.sku}</span>
                    <span>Stok {p.stok}</span>
                  </div>
                  <p className="mt-2 font-semibold text-sm text-foreground">{p.nama}</p>
                  <p className="mt-1 font-mono text-sm font-bold text-indigo-500 dark:text-cyan-400">
                    {formatRupiah(p.harga)}
                  </p>
                </button>
              ))}
            </div>

            <Card className="lg:col-span-4 h-fit">
              <CardHeader>
                <CardTitle className="text-base">Struk Kasir</CardTitle>
                <CardDescription>Checkout langsung membuat jurnal akuntansi otomatis.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {cart.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-6 text-center">Klik produk untuk menambahkan ke transaksi.</p>
                ) : (
                  <div className="space-y-2">
                    {cart.map((c) => (
                      <div key={c.id} className="flex items-center justify-between text-xs border-b border-border pb-2">
                        <span>{c.nama} &times; {c.qty}</span>
                        <div className="flex items-center gap-2 font-mono">
                          <span>{formatRupiah(c.harga * c.qty)}</span>
                          <button type="button" onClick={() => setCart((p) => p.filter((x) => x.id !== c.id))} aria-label="Hapus">
                            <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex justify-between pt-2 font-mono font-bold">
                  <span>Total</span>
                  <span>{formatRupiah(cartTotal)}</span>
                </div>
                <Button className="w-full" disabled={cart.length === 0} onClick={checkoutPos}>
                  <CheckCircle2 className="h-4 w-4" /> Bayar & Posting Jurnal
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="ledger">
            <Card>
              <CardContent className="pt-6 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                      <th className="py-2 pr-3">Waktu</th><th className="py-2 px-3">Unit</th><th className="py-2 px-3">Keterangan</th><th className="py-2 px-3">Debit</th><th className="py-2 px-3">Kredit</th><th className="py-2 pl-3 text-right">Nominal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-xs">
                    {state.journals.map((j) => (
                      <tr key={j.id}>
                        <td className="py-3 pr-3 font-mono">{j.tanggal}</td>
                        <td className="py-3 px-3"><Badge variant="outline">{j.unit}</Badge></td>
                        <td className="py-3 px-3">{j.keterangan}</td>
                        <td className="py-3 px-3 font-mono text-cyan-600 dark:text-cyan-400">{j.debitAkun}</td>
                        <td className="py-3 px-3 font-mono text-indigo-500 dark:text-indigo-300">{j.kreditAkun}</td>
                        <td className="py-3 pl-3 text-right font-mono font-semibold">{formatRupiah(j.nominal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      <DemoSwitcherDock currentSlug="mini-erp" brandName={brandName} onReset={handleReset} />
    </div>
  );
}
