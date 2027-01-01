"use client";

import * as React from "react";
import { toast } from "sonner";
import { Truck, Wallet, Package, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DemoSwitcherDock } from "@/components/demo/demo-switcher-dock";
import { INITIAL_CATERING, createSandboxStore } from "@/components/demo/demo-data";
import { formatRupiah } from "@/lib/utils";

export function CateringDemo({ brandName }: { brandName: string }) {
  const sandbox = React.useMemo(() => createSandboxStore("catering", INITIAL_CATERING), []);
  const [state, setState] = React.useState(INITIAL_CATERING);
  const [clientName, setClientName] = React.useState("");
  const [portions, setPortions] = React.useState("50");

  React.useEffect(() => {
    setState(sandbox.read());
  }, [sandbox]);

  const update = (next: typeof INITIAL_CATERING) => {
    setState(next);
    sandbox.write(next);
  };

  const handleReset = () => {
    setState(sandbox.reset());
    toast.success("Data demo Katering berhasil di-reset.");
  };

  const addDelivery = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim()) return;
    const qty = Math.max(1, Number(portions) || 30);
    update({
      ...state,
      deliveries: [
        {
          id: `cd-${Date.now()}`,
          pelanggan: clientName.trim(),
          paket: "Box Nusantara",
          porsi: qty,
          hargaSatuan: 28000,
          status: "Terjadwal",
        },
        ...state.deliveries,
      ],
    });
    setClientName("");
    toast.success("Jadwal pengiriman & tagihan ditambahkan.");
  };

  const totalRevenue = state.deliveries.reduce((s, d) => s + d.porsi * d.hargaSatuan, 0);
  const totalExpense = state.expenses.reduce((s, e) => s + e.nominal, 0);

  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="border-b border-border bg-card/70 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Badge variant="cyan">LIVE DEMO SANDBOX</Badge>
            <h1 className="mt-2 font-display text-2xl font-bold text-foreground">
              Aplikasi Pengelolaan Katering — Order, Dapur & Kas
            </h1>
          </div>
          <p className="text-xs text-muted-foreground font-mono">/demo/catering</p>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card><CardHeader className="pb-2"><CardDescription className="flex justify-between">Omzet Pengiriman <Truck className="h-4 w-4 text-cyan-500" /></CardDescription><CardTitle className="font-mono text-2xl">{formatRupiah(totalRevenue)}</CardTitle></CardHeader></Card>
          <Card><CardHeader className="pb-2"><CardDescription className="flex justify-between">Belanja Dapur <Package className="h-4 w-4 text-amber-500" /></CardDescription><CardTitle className="font-mono text-2xl">{formatRupiah(totalExpense)}</CardTitle></CardHeader></Card>
          <Card><CardHeader className="pb-2"><CardDescription className="flex justify-between">Estimasi Laba Bersih <Wallet className="h-4 w-4 text-indigo-500" /></CardDescription><CardTitle className="font-mono text-2xl text-cyan-600 dark:text-cyan-400">{formatRupiah(totalRevenue - totalExpense)}</CardTitle></CardHeader></Card>
        </div>

        <Tabs defaultValue="delivery">
          <TabsList>
            <TabsTrigger value="delivery">Pengiriman Harian</TabsTrigger>
            <TabsTrigger value="stock">Stok Logistik</TabsTrigger>
            <TabsTrigger value="expenses">Belanja & Buku Kas</TabsTrigger>
          </TabsList>

          <TabsContent value="delivery" className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-base">Tambah Pengiriman Katering</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={addDelivery} className="flex flex-col sm:flex-row gap-3">
                  <Input placeholder="Nama klien / instansi..." value={clientName} onChange={(e) => setClientName(e.target.value)} />
                  <Input type="number" min={1} className="sm:w-32" placeholder="Porsi" value={portions} onChange={(e) => setPortions(e.target.value)} />
                  <Button type="submit"><Plus className="h-4 w-4" /> Jadwalkan</Button>
                </form>
              </CardContent>
            </Card>
            <div className="space-y-3">
              {state.deliveries.map((d) => (
                <Card key={d.id}>
                  <CardContent className="pt-5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-foreground">{d.pelanggan}</p>
                      <p className="text-xs text-muted-foreground">{d.paket} • {d.porsi} porsi &times; {formatRupiah(d.hargaSatuan)}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-bold">{formatRupiah(d.porsi * d.hargaSatuan)}</span>
                      <Badge variant={d.status === "Selesai" ? "cyan" : d.status === "Dikirim" ? "default" : "warning"}>{d.status}</Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="stock" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {state.stocks.map((st) => {
              const low = st.stok < st.min;
              return (
                <Card key={st.nama}>
                  <CardHeader>
                    <CardTitle className="text-sm">{st.nama}</CardTitle>
                    <CardDescription className="font-mono text-xl font-bold text-foreground">{st.stok} {st.satuan}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Badge variant={low ? "destructive" : "cyan"}>{low ? "Stok Menipis" : "Aman"} (min {st.min})</Badge>
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>

          <TabsContent value="expenses">
            <Card>
              <CardContent className="pt-6 space-y-3">
                {state.expenses.map((ex) => (
                  <div key={ex.id} className="flex items-center justify-between border-b border-border last:border-b-0 pb-3 last:pb-0">
                    <div>
                      <p className="font-medium text-sm">{ex.item}</p>
                      <p className="text-xs text-muted-foreground">{ex.kategori} • {ex.tanggal}</p>
                    </div>
                    <span className="font-mono text-sm text-rose-500">-{formatRupiah(ex.nominal)}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      <DemoSwitcherDock currentSlug="catering" brandName={brandName} onReset={handleReset} />
    </div>
  );
}
