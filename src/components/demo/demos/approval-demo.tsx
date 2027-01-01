"use client";

import * as React from "react";
import { toast } from "sonner";
import { Check, Plus, RotateCcw, X, ClipboardList, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DemoSwitcherDock } from "@/components/demo/demo-switcher-dock";
import { INITIAL_APPROVAL, createSandboxStore } from "@/components/demo/demo-data";

export function ApprovalDemo({ brandName }: { brandName: string }) {
  const sandbox = React.useMemo(() => createSandboxStore("approval", INITIAL_APPROVAL), []);
  const [state, setState] = React.useState(INITIAL_APPROVAL);
  const [newField, setNewField] = React.useState("");

  React.useEffect(() => {
    setState(sandbox.read());
  }, [sandbox]);

  const update = (next: typeof INITIAL_APPROVAL) => {
    setState(next);
    sandbox.write(next);
  };

  const handleReset = () => {
    setState(sandbox.reset());
    toast.success("Data demo Approval berhasil di-reset.");
  };

  const actRequest = (id: string, action: "APPROVE" | "REVISE" | "REJECT") => {
    update({
      ...state,
      requests: state.requests.map((r) => {
        if (r.id !== id) return r;
        if (action === "REJECT") {
          return { ...r, status: "Ditolak", riwayat: [...r.riwayat, "Ditolak oleh Approver (Sandbox)"] };
        }
        if (action === "REVISE") {
          return { ...r, status: "Revisi", riwayat: [...r.riwayat, "Dikembalikan untuk revisi"] };
        }
        const nextStep = r.tahapSaatIni + 1;
        if (nextStep > r.totalTahap) {
          return { ...r, tahapSaatIni: r.totalTahap, status: "Disetujui", riwayat: [...r.riwayat, `Disetujui final (Tahap ${r.totalTahap})`] };
        }
        return { ...r, tahapSaatIni: nextStep, status: "Menunggu", riwayat: [...r.riwayat, `Disetujui Tahap ${r.tahapSaatIni}`] };
      }),
    });
    toast.success("Aksi approval dicatat ke audit trail.");
  };

  const addField = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newField.trim()) return;
    update({
      ...state,
      fields: [...state.fields, { id: `f-${Date.now()}`, label: newField.trim(), type: "Teks", required: true }],
    });
    setNewField("");
    toast.success("Field dinamis ditambahkan ke template formulir.");
  };

  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="border-b border-border bg-card/70 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Badge variant="violet">LIVE DEMO SANDBOX</Badge>
            <h1 className="mt-2 font-display text-2xl font-bold text-foreground">
              Aplikasi Approval — Form Builder & Workflow Digital
            </h1>
          </div>
          <p className="text-xs text-muted-foreground font-mono">/demo/approval</p>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Tabs defaultValue="inbox">
          <TabsList>
            <TabsTrigger value="inbox"><ClipboardList className="h-4 w-4 mr-1.5" /> Inbox Persetujuan</TabsTrigger>
            <TabsTrigger value="builder"><Wrench className="h-4 w-4 mr-1.5" /> Dynamic Form Builder</TabsTrigger>
          </TabsList>

          <TabsContent value="inbox" className="space-y-4">
            {state.requests.map((r) => (
              <Card key={r.id}>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-indigo-500">{r.kode}</span>
                      <Badge variant="outline">{r.jenisForm}</Badge>
                      <Badge variant={r.status === "Disetujui" ? "cyan" : r.status === "Ditolak" ? "destructive" : "warning"}>
                        {r.status}
                      </Badge>
                    </div>
                    <span className="font-mono text-xs text-muted-foreground">
                      Tahap {r.tahapSaatIni}/{r.totalTahap}
                    </span>
                  </div>
                  <CardTitle className="text-lg">{r.judul}</CardTitle>
                  <CardDescription>Pemohon: {r.pemohon}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-xl border border-border bg-background/60 p-3 text-xs space-y-1">
                    <p className="font-semibold text-foreground">Audit Trail:</p>
                    {r.riwayat.map((h, i) => (
                      <p key={`${r.id}-h-${i}`} className="text-muted-foreground">• {h}</p>
                    ))}
                  </div>
                  {r.status === "Menunggu" && (
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="cyan" onClick={() => actRequest(r.id, "APPROVE")}>
                        <Check className="h-3.5 w-3.5" /> Setujui Tahap
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => actRequest(r.id, "REVISE")}>
                        <RotateCcw className="h-3.5 w-3.5" /> Minta Revisi
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => actRequest(r.id, "REJECT")}>
                        <X className="h-3.5 w-3.5" /> Tolak
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="builder" className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-base">Tambah Kolom Formulir Dinamis</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={addField} className="flex flex-col sm:flex-row gap-3">
                  <Input placeholder="Nama field baru (mis. Nomor Rekening)..." value={newField} onChange={(e) => setNewField(e.target.value)} />
                  <Button type="submit"><Plus className="h-4 w-4" /> Tambah Field</Button>
                </form>
              </CardContent>
            </Card>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {state.fields.map((f, i) => (
                <div key={f.id} className="rounded-xl border border-border bg-card p-4 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-sm text-foreground">{i + 1}. {f.label}</p>
                    <p className="text-xs text-muted-foreground font-mono">Tipe: {f.type} {f.required ? "• Wajib" : "• Opsional"}</p>
                  </div>
                  <Badge variant="outline">Field</Badge>
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </main>

      <DemoSwitcherDock currentSlug="approval" brandName={brandName} onReset={handleReset} />
    </div>
  );
}
