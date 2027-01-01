"use client";

import * as React from "react";
import { toast } from "sonner";
import { Award, BookOpen, CheckCircle2, QrCode, PlayCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DemoSwitcherDock } from "@/components/demo/demo-switcher-dock";
import { INITIAL_LMS, createSandboxStore } from "@/components/demo/demo-data";

export function LmsDemo({ brandName }: { brandName: string }) {
  const sandbox = React.useMemo(() => createSandboxStore("lms", INITIAL_LMS), []);
  const [state, setState] = React.useState(INITIAL_LMS);

  React.useEffect(() => {
    setState(sandbox.read());
  }, [sandbox]);

  const update = (next: typeof INITIAL_LMS) => {
    setState(next);
    sandbox.write(next);
  };

  const handleReset = () => {
    setState(sandbox.reset());
    toast.success("Data demo LMS berhasil di-reset.");
  };

  const completeModule = (id: string) => {
    update({
      ...state,
      courses: state.courses.map((c) =>
        c.id === id && c.modulSelesai < c.totalModul
          ? { ...c, modulSelesai: c.modulSelesai + 1 }
          : c
      ),
    });
    toast.success("Progres modul tersimpan di sandbox.");
  };

  const gradeSubmission = (id: string, skor: number) => {
    update({
      ...state,
      submissions: state.submissions.map((s) =>
        s.id === id ? { ...s, status: "Lulus", skor } : s
      ),
    });
    toast.success(`Tugas dinilai ${skor} & sertifikat siap terbit.`);
  };

  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="border-b border-border bg-card/70 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="violet">LIVE DEMO SANDBOX</Badge>
              <Badge variant="outline" className="font-mono text-[10px]">Platform E-Learning Institusi</Badge>
            </div>
            <h1 className="mt-2 font-display text-2xl font-bold text-foreground">
              Modern LMS Platform — E-Learning & Sertifikat QR
            </h1>
          </div>
          <p className="text-xs text-muted-foreground font-mono">/demo/lms</p>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <Tabs defaultValue="courses">
          <TabsList>
            <TabsTrigger value="courses"><BookOpen className="h-4 w-4 mr-1.5" /> Katalog Kursus</TabsTrigger>
            <TabsTrigger value="review"><CheckCircle2 className="h-4 w-4 mr-1.5" /> Review Queue ({state.submissions.filter((s) => s.status === "Menunggu Nilai").length})</TabsTrigger>
            <TabsTrigger value="certs"><Award className="h-4 w-4 mr-1.5" /> Verifikasi Sertifikat</TabsTrigger>
          </TabsList>

          <TabsContent value="courses" className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {state.courses.map((c) => {
              const pct = Math.round((c.modulSelesai / c.totalModul) * 100);
              const done = c.modulSelesai >= c.totalModul;
              return (
                <Card key={c.id} className="flex flex-col justify-between">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <Badge variant="violet">{c.kategori}</Badge>
                      <span className="font-mono text-xs text-muted-foreground">{c.jp} JP</span>
                    </div>
                    <CardTitle className="text-base mt-2">{c.judul}</CardTitle>
                    <CardDescription>{c.instruktur}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <div className="flex justify-between text-xs mb-1.5 font-mono">
                        <span>Modul {c.modulSelesai}/{c.totalModul}</span>
                        <span>{pct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-secondary overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <Button
                      className="w-full"
                      size="sm"
                      variant={done ? "secondary" : "default"}
                      disabled={done}
                      onClick={() => completeModule(c.id)}
                    >
                      <PlayCircle className="h-4 w-4" />
                      {done ? "Sertifikat Tersedia" : "Selesaikan Modul Berikutnya"}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>

          <TabsContent value="review" className="space-y-3">
            {state.submissions.map((s) => (
              <Card key={s.id}>
                <CardContent className="pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-foreground">{s.peserta}</p>
                      <Badge variant={s.status === "Lulus" ? "cyan" : "warning"}>{s.status}</Badge>
                      {s.skor !== null && <span className="font-mono text-xs font-bold text-cyan-500">Skor {s.skor}</span>}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{s.kursus} — {s.tugas}</p>
                  </div>
                  {s.status === "Menunggu Nilai" && (
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => gradeSubmission(s.id, 85)}>Beri Nilai 85</Button>
                      <Button size="sm" variant="cyan" onClick={() => gradeSubmission(s.id, 95)}>Beri Nilai 95</Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="certs">
            <Card className="max-w-xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><QrCode className="h-5 w-5 text-cyan-500" /> Simulasi Validasi Sertifikat QR</CardTitle>
                <CardDescription>Setiap sertifikat lulusan memiliki nomor seri unik untuk verifikasi publik.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-5 space-y-2">
                  <p className="font-mono text-xs text-cyan-600 dark:text-cyan-400">SERIAL: CERT-EDU-2027-00419</p>
                  <p className="font-display text-lg font-bold">Tika Amalia</p>
                  <p className="text-xs text-muted-foreground">Manajemen Kelas & Evaluasi Formatif • 8 JP • Nilai 94 (Lulus)</p>
                  <Badge variant="cyan">Terverifikasi Digital</Badge>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      <DemoSwitcherDock currentSlug="lms" brandName={brandName} onReset={handleReset} />
    </div>
  );
}
