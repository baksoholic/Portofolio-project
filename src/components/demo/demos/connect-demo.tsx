"use client";

import * as React from "react";
import { toast } from "sonner";
import { FileText, CheckCircle2, Plus, Target } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DemoSwitcherDock } from "@/components/demo/demo-switcher-dock";
import { INITIAL_CONNECT, createSandboxStore } from "@/components/demo/demo-data";

export function ConnectDemo({ brandName }: { brandName: string }) {
  const sandbox = React.useMemo(() => createSandboxStore("connect", INITIAL_CONNECT), []);
  const [state, setState] = React.useState(INITIAL_CONNECT);
  const [docTitle, setDocTitle] = React.useState("");

  React.useEffect(() => {
    setState(sandbox.read());
  }, [sandbox]);

  const update = (next: typeof INITIAL_CONNECT) => {
    setState(next);
    sandbox.write(next);
  };

  const handleReset = () => {
    setState(sandbox.reset());
    toast.success("Data demo Connect Suite di-reset.");
  };

  const addDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim()) return;
    const seq = String(state.docs.length + 13).padStart(3, "0");
    update({
      ...state,
      docs: [
        {
          id: `d-${Date.now()}`,
          nomor: `${seq}/SK/EDU/I/2027`,
          judul: docTitle.trim(),
          kategori: "Surat Keluar",
          unit: "Unit A",
          status: "Menunggu Review",
          tanggal: "07 Jan 2027",
        },
        ...state.docs,
      ],
    });
    setDocTitle("");
    toast.success("Surat keluar bernomor otomatis berhasil dibuat.");
  };

  const approveDoc = (id: string) => {
    update({
      ...state,
      docs: state.docs.map((d) => (d.id === id ? { ...d, status: "Disetujui" } : d)),
    });
    toast.success("Dokumen resmi disetujui pimpinan.");
  };

  const bumpKpi = (id: string, delta: number) => {
    update({
      ...state,
      kpis: state.kpis.map((k) =>
        k.id === id ? { ...k, realisasi: Math.max(0, Math.min(k.target, k.realisasi + delta)) } : k
      ),
    });
  };

  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="border-b border-border bg-card/70 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="cyan">LIVE DEMO SANDBOX</Badge>
              <Badge variant="outline" className="font-mono text-[10px]">Portal Arsip & KPI</Badge>
            </div>
            <h1 className="mt-2 font-display text-2xl font-bold text-foreground">
              Connect Suite — KPI Tracking & Manajemen Dokumen
            </h1>
          </div>
          <p className="text-xs text-muted-foreground font-mono">/demo/connect</p>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <Tabs defaultValue="kpi">
          <TabsList>
            <TabsTrigger value="kpi"><Target className="h-4 w-4 mr-1.5" /> KPI Scorecard</TabsTrigger>
            <TabsTrigger value="docs"><FileText className="h-4 w-4 mr-1.5" /> Persuratan & Arsip</TabsTrigger>
          </TabsList>

          <TabsContent value="kpi" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {state.kpis.map((k) => {
                const pct = Math.round((k.realisasi / k.target) * 100);
                const barColor = pct >= 90 ? "bg-cyan-500" : pct >= 75 ? "bg-indigo-500" : "bg-amber-500";
                return (
                  <Card key={k.id}>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs text-muted-foreground">{k.kode}</span>
                        <Badge variant={pct >= 90 ? "cyan" : pct >= 75 ? "default" : "warning"}>{pct}%</Badge>
                      </div>
                      <CardTitle className="text-base">{k.nama}</CardTitle>
                      <CardDescription>{k.perspektif} • Bobot {k.bobot}%</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="h-2.5 w-full rounded-full bg-secondary overflow-hidden">
                        <div className={`h-full transition-all ${barColor}`} style={{ width: `${Math.min(100, pct)}%` }} />
                      </div>
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span>Realisasi: {k.realisasi} / {k.target} {k.satuan}</span>
                        <div className="flex gap-1.5">
                          <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => bumpKpi(k.id, -5)}>-5</Button>
                          <Button size="sm" variant="secondary" className="h-7 px-2" onClick={() => bumpKpi(k.id, 5)}>+5</Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="docs" className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-base">Registrasi Surat Keluar (Auto-Numbering)</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={addDoc} className="flex flex-col sm:flex-row gap-3">
                  <Input placeholder="Judul surat / laporan dinas..." value={docTitle} onChange={(e) => setDocTitle(e.target.value)} />
                  <Button type="submit"><Plus className="h-4 w-4" /> Buat & Nomor Otomatis</Button>
                </form>
              </CardContent>
            </Card>
            <div className="space-y-3">
              {state.docs.map((d) => (
                <Card key={d.id}>
                  <CardContent className="pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-indigo-500">{d.nomor}</span>
                        <Badge variant="outline">{d.kategori}</Badge>
                        <Badge variant={d.status === "Disetujui" ? "cyan" : "warning"}>{d.status}</Badge>
                      </div>
                      <p className="mt-1 font-semibold text-foreground">{d.judul}</p>
                      <p className="text-xs text-muted-foreground">{d.unit} • {d.tanggal}</p>
                    </div>
                    {d.status === "Menunggu Review" && (
                      <Button size="sm" variant="cyan" onClick={() => approveDoc(d.id)}>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Setujui Dokumen
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </main>

      <DemoSwitcherDock currentSlug="connect" brandName={brandName} onReset={handleReset} />
    </div>
  );
}
