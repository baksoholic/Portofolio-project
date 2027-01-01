"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { Check, X, Plus, Users, CalendarCheck, Wallet, Award } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DemoSwitcherDock } from "@/components/demo/demo-switcher-dock";
import { INITIAL_HRMS, createSandboxStore } from "@/components/demo/demo-data";
import { formatRupiah } from "@/lib/utils";

export function HrmsDemo({ brandName }: { brandName: string }) {
  const sandbox = React.useMemo(() => createSandboxStore("hrms", INITIAL_HRMS), []);
  const [state, setState] = React.useState(INITIAL_HRMS);
  const [newName, setNewName] = React.useState("");
  const [newRole, setNewRole] = React.useState("");

  React.useEffect(() => {
    setState(sandbox.read());
  }, [sandbox]);

  const updateState = (next: typeof INITIAL_HRMS) => {
    setState(next);
    sandbox.write(next);
  };

  const handleReset = () => {
    const clean = sandbox.reset();
    setState(clean);
    toast.success("Data demo HRMS berhasil di-reset ke kondisi awal.");
  };

  const addEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newRole.trim()) return;
    const next = {
      ...state,
      employees: [
        {
          id: `e-${Date.now()}`,
          nip: `EDU-27${String(state.employees.length + 10).padStart(3, "0")}`,
          nama: newName.trim(),
          jabatan: newRole.trim(),
          unit: "Unit A",
          statusKepegawaian: "Kontrak" as const,
          hadir: 20,
          terlambat: 0,
          gajiPokok: 5000000,
          skorKinerja: 85,
        },
        ...state.employees,
      ],
    };
    updateState(next);
    setNewName("");
    setNewRole("");
    toast.success("Pegawai dummy ditambahkan ke sandbox.");
  };

  const advanceLeave = (id: string, approve: boolean) => {
    const next = {
      ...state,
      leaves: state.leaves.map((l) => {
        if (l.id !== id) return l;
        if (!approve) return { ...l, status: "Ditolak" as const };
        if (l.status === "Menunggu Atasan") return { ...l, status: "Menunggu HR" as const };
        return { ...l, status: "Disetujui" as const };
      }),
    };
    updateState(next);
    toast.success(approve ? "Tahap persetujuan cuti diperbarui." : "Pengajuan cuti ditolak.");
  };

  const totalPayroll = state.employees.reduce((sum, e) => {
    const transport = e.hadir * 35000;
    const gross = e.gajiPokok + transport;
    const pph = gross > 5500000 ? Math.round((gross - 5500000) * 0.05) : 0;
    return sum + (gross - pph);
  }, 0);

  const avgScore = Math.round(
    state.employees.reduce((s, e) => s + e.skorKinerja, 0) / Math.max(1, state.employees.length)
  );

  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="border-b border-border bg-card/70 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="default">LIVE DEMO SANDBOX</Badge>
              <Badge variant="outline" className="font-mono text-[10px]">Data Dummy Indonesia</Badge>
            </div>
            <h1 className="mt-2 font-display text-2xl font-bold text-foreground">
              HRMS — Sistem Kepegawaian & Penggajian
            </h1>
          </div>
          <p className="text-xs text-muted-foreground font-mono">/demo/hrms • Tidak terhubung DB produksi</p>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card><CardHeader className="pb-2"><CardDescription className="flex justify-between">Total Pegawai <Users className="h-4 w-4 text-indigo-500" /></CardDescription><CardTitle className="font-mono text-2xl">{state.employees.length}</CardTitle></CardHeader></Card>
          <Card><CardHeader className="pb-2"><CardDescription className="flex justify-between">Cuti Pending <CalendarCheck className="h-4 w-4 text-amber-500" /></CardDescription><CardTitle className="font-mono text-2xl">{state.leaves.filter((l) => l.status.startsWith("Menunggu")).length}</CardTitle></CardHeader></Card>
          <Card><CardHeader className="pb-2"><CardDescription className="flex justify-between">Estimasi Payroll Net <Wallet className="h-4 w-4 text-cyan-500" /></CardDescription><CardTitle className="font-mono text-xl sm:text-2xl">{formatRupiah(totalPayroll)}</CardTitle></CardHeader></Card>
          <Card><CardHeader className="pb-2"><CardDescription className="flex justify-between">Rata-rata Kinerja <Award className="h-4 w-4 text-violet-500" /></CardDescription><CardTitle className="font-mono text-2xl">{avgScore}/100</CardTitle></CardHeader></Card>
        </div>

        <Tabs defaultValue="employees">
          <TabsList>
            <TabsTrigger value="employees">Data Pegawai</TabsTrigger>
            <TabsTrigger value="leaves">Approval Cuti 2-Tahap</TabsTrigger>
            <TabsTrigger value="payroll">Simulasi Payroll & PPh 21</TabsTrigger>
            <TabsTrigger value="analytics">Grafik Kinerja</TabsTrigger>
          </TabsList>

          <TabsContent value="employees" className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-base">Tambah Pegawai Simulasi</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={addEmployee} className="flex flex-col sm:flex-row gap-3">
                  <Input placeholder="Nama lengkap pegawai..." value={newName} onChange={(e) => setNewName(e.target.value)} />
                  <Input placeholder="Jabatan..." value={newRole} onChange={(e) => setNewRole(e.target.value)} />
                  <Button type="submit"><Plus className="h-4 w-4" /> Tambah</Button>
                </form>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                      <th className="py-2.5 pr-4">NIP</th><th className="py-2.5 px-3">Nama</th><th className="py-2.5 px-3">Jabatan</th><th className="py-2.5 px-3">Status</th><th className="py-2.5 pl-3 text-right">Hadir / Telat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {state.employees.map((e) => (
                      <tr key={e.id}>
                        <td className="py-3 pr-4 font-mono text-xs">{e.nip}</td>
                        <td className="py-3 px-3 font-medium">{e.nama}</td>
                        <td className="py-3 px-3 text-muted-foreground">{e.jabatan} ({e.unit})</td>
                        <td className="py-3 px-3"><Badge variant="outline">{e.statusKepegawaian}</Badge></td>
                        <td className="py-3 pl-3 text-right font-mono text-xs">{e.hadir} hr / {e.terlambat} telat</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="leaves" className="space-y-3">
            {state.leaves.map((l) => (
              <Card key={l.id}>
                <CardContent className="pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-foreground">{l.nama}</p>
                      <Badge variant="outline">{l.jenis}</Badge>
                      <Badge variant={l.status === "Disetujui" ? "cyan" : l.status === "Ditolak" ? "destructive" : "warning"}>{l.status}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{l.unit} • {l.tanggal} ({l.durasi} hari)</p>
                  </div>
                  {l.status.startsWith("Menunggu") && (
                    <div className="flex gap-2">
                      <Button size="sm" variant="cyan" onClick={() => advanceLeave(l.id, true)}>
                        <Check className="h-3.5 w-3.5" /> {l.status === "Menunggu Atasan" ? "Setujui (Atasan)" : "Finalisasi (HR)"}
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => advanceLeave(l.id, false)}>
                        <X className="h-3.5 w-3.5" /> Tolak
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="payroll">
            <Card>
              <CardHeader><CardTitle className="text-base">Rincian Payroll Otomatis (Dummy)</CardTitle><CardDescription>Tunjangan transport Rp 35.000/kehadiran dan estimasi PPh 21 progresif sederhana.</CardDescription></CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                      <th className="py-2.5 pr-4">Pegawai</th><th className="py-2.5 px-3 text-right">Gaji Pokok</th><th className="py-2.5 px-3 text-right">Transport</th><th className="py-2.5 px-3 text-right">PPh 21</th><th className="py-2.5 pl-3 text-right">Take Home Pay</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border font-mono text-xs">
                    {state.employees.map((e) => {
                      const transport = e.hadir * 35000;
                      const gross = e.gajiPokok + transport;
                      const pph = gross > 5500000 ? Math.round((gross - 5500000) * 0.05) : 0;
                      return (
                        <tr key={e.id}>
                          <td className="py-3 pr-4 font-sans font-medium text-sm">{e.nama}</td>
                          <td className="py-3 px-3 text-right">{formatRupiah(e.gajiPokok)}</td>
                          <td className="py-3 px-3 text-right">{formatRupiah(transport)}</td>
                          <td className="py-3 px-3 text-right text-rose-500">-{formatRupiah(pph)}</td>
                          <td className="py-3 pl-3 text-right font-bold text-cyan-600 dark:text-cyan-400">{formatRupiah(gross - pph)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="analytics">
            <Card>
              <CardHeader><CardTitle className="text-base">Distribusi Skor Kinerja Pegawai</CardTitle></CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={state.employees}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                    <XAxis dataKey="nama" tick={{ fontSize: 11, fill: "#A1A1AA" }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#A1A1AA" }} />
                    <Tooltip contentStyle={{ backgroundColor: "#111114", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 12 }} />
                    <Bar dataKey="skorKinerja" name="Skor" fill="#6366F1" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      <DemoSwitcherDock currentSlug="hrms" brandName={brandName} onReset={handleReset} />
    </div>
  );
}
