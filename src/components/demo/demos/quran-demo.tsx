"use client";

import * as React from "react";
import { toast } from "sonner";
import { BookOpen, Plus, Award, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { DemoSwitcherDock } from "@/components/demo/demo-switcher-dock";
import { INITIAL_QURAN, createSandboxStore } from "@/components/demo/demo-data";

export function QuranDemo({ brandName }: { brandName: string }) {
  const sandbox = React.useMemo(() => createSandboxStore("quran-learning", INITIAL_QURAN), []);
  const [state, setState] = React.useState(INITIAL_QURAN);
  const [santri, setSantri] = React.useState("Aisyah Humaira");
  const [materi, setMateri] = React.useState("");
  const [skorM, setSkorM] = React.useState("90");
  const [skorT, setSkorT] = React.useState("88");

  React.useEffect(() => {
    setState(sandbox.read());
  }, [sandbox]);

  const update = (next: typeof INITIAL_QURAN) => {
    setState(next);
    sandbox.write(next);
  };

  const handleReset = () => {
    setState(sandbox.reset());
    toast.success("Data demo Pembelajaran Qur'an berhasil di-reset.");
  };

  const addSetoran = (e: React.FormEvent) => {
    e.preventDefault();
    if (!materi.trim()) return;
    const m = Math.min(100, Math.max(50, Number(skorM) || 85));
    const t = Math.min(100, Math.max(50, Number(skorT) || 85));
    const avg = Math.round((m + t) / 2);

    update({
      logs: [
        {
          id: `ql-${Date.now()}`,
          santri,
          jenis: "Ziyadah",
          materi: materi.trim(),
          skorMakhraj: m,
          skorTajwid: t,
          tanggal: "Hari ini",
        },
        ...state.logs,
      ],
      students: state.students.map((st) =>
        st.nama === santri
          ? {
              ...st,
              setoranTerakhir: materi.trim(),
              rataSkor: Math.round((st.rataSkor + avg) / 2),
              status: avg >= 90 ? "Siap Munaqasyah" : avg >= 80 ? "Lancar" : "Perlu Pendampingan",
            }
          : st
      ),
    });
    setMateri("");
    toast.success(`Setoran mutaba'ah ${santri} berhasil dicatat.`);
  };

  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="border-b border-border bg-card/70 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="cyan">LIVE DEMO SANDBOX</Badge>
              <Badge variant="outline" className="font-mono text-[10px]">
                Adapter Demo Mandiri (Data Dummy Terisolasi)
              </Badge>
            </div>
            <h1 className="mt-2 font-display text-2xl font-bold text-foreground">
              Pengelolaan Pembelajaran Qur&apos;an — Halaqah & Mutaba&apos;ah
            </h1>
          </div>
          <p className="text-xs text-muted-foreground font-mono">/demo/quran-learning</p>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card><CardHeader className="pb-2"><CardDescription className="flex justify-between">Total Santri Aktif <BookOpen className="h-4 w-4 text-cyan-500" /></CardDescription><CardTitle className="font-mono text-2xl">{state.students.length}</CardTitle></CardHeader></Card>
          <Card><CardHeader className="pb-2"><CardDescription className="flex justify-between">Siap Munaqasyah <Award className="h-4 w-4 text-indigo-500" /></CardDescription><CardTitle className="font-mono text-2xl">{state.students.filter((s) => s.status === "Siap Munaqasyah").length}</CardTitle></CardHeader></Card>
          <Card><CardHeader className="pb-2"><CardDescription className="flex justify-between">Perlu Pendampingan <AlertCircle className="h-4 w-4 text-amber-500" /></CardDescription><CardTitle className="font-mono text-2xl">{state.students.filter((s) => s.status === "Perlu Pendampingan").length}</CardTitle></CardHeader></Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Input Setoran Mutaba&apos;ah Harian</CardTitle>
            <CardDescription>Nilai makhraj & tajwid langsung memperbarui status capaian santri.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={addSetoran} className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              <select
                value={santri}
                onChange={(e) => setSantri(e.target.value)}
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
                aria-label="Pilih santri"
              >
                {state.students.map((s) => (
                  <option key={s.id} value={s.nama}>{s.nama}</option>
                ))}
              </select>
              <Input
                placeholder="Surat / Ayat / Hal..."
                className="sm:col-span-2"
                value={materi}
                onChange={(e) => setMateri(e.target.value)}
              />
              <div className="flex gap-2">
                <Input type="number" min={50} max={100} value={skorM} onChange={(e) => setSkorM(e.target.value)} title="Skor Makhraj" aria-label="Skor Makhraj" />
                <Input type="number" min={50} max={100} value={skorT} onChange={(e) => setSkorT(e.target.value)} title="Skor Tajwid" aria-label="Skor Tajwid" />
              </div>
              <Button type="submit"><Plus className="h-4 w-4" /> Catat</Button>
            </form>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-7">
            <CardHeader><CardTitle className="text-base">Daftar Halaqah & Progres Santri</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                    <th className="py-2 pr-3">Santri</th><th className="py-2 px-3">Level</th><th className="py-2 px-3">Terakhir</th><th className="py-2 pl-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-xs">
                  {state.students.map((st) => (
                    <tr key={st.id}>
                      <td className="py-3 pr-3"><div className="font-semibold text-foreground text-sm">{st.nama}</div><div className="text-muted-foreground">{st.halaqah}</div></td>
                      <td className="py-3 px-3">{st.level} <span className="font-mono text-muted-foreground">({st.rataSkor})</span></td>
                      <td className="py-3 px-3">{st.setoranTerakhir}</td>
                      <td className="py-3 pl-3 text-right"><Badge variant={st.status === "Siap Munaqasyah" ? "cyan" : st.status === "Lancar" ? "default" : "warning"}>{st.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader><CardTitle className="text-base">Log Setoran Terbaru</CardTitle></CardHeader>
            <CardContent className="space-y-2.5">
              {state.logs.map((l) => (
                <div key={l.id} className="rounded-xl border border-border bg-background/60 p-3 text-xs">
                  <div className="flex justify-between font-semibold">
                    <span>{l.santri}</span>
                    <Badge variant="outline">{l.jenis}</Badge>
                  </div>
                  <p className="mt-1 text-foreground">{l.materi}</p>
                  <p className="mt-1 font-mono text-muted-foreground">Makhraj {l.skorMakhraj} • Tajwid {l.skorTajwid} • {l.tanggal}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </main>

      <DemoSwitcherDock currentSlug="quran-learning" brandName={brandName} onReset={handleReset} />
    </div>
  );
}
