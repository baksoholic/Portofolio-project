"use client";

import * as React from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Loader2, ExternalLink } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface ProductRow {
  id: string;
  slug: string;
  name: string;
  caseStudySublabel: string | null;
  category: string;
  shortSummary: string;
  fullDescription: string;
  features: string[];
  techStack: string[];
  serverRequirements: string;
  installEstimate: string;
  accentToken: string;
  bentoSpan: string;
  demoEnabled: boolean;
  demoUrl: string;
  demoAccountEmail: string;
  demoAccountPasswordConfigured: boolean;
  demoNotes: string;
  status: string;
  sortOrder: number;
}

const EMPTY_FORM = {
  slug: "",
  name: "",
  caseStudySublabel: "",
  category: "SDM & Operasional",
  shortSummary: "",
  fullDescription: "",
  featuresText: "",
  techStackText: "",
  serverRequirements: "VPS 2 vCPU, 4 GB RAM, 40 GB SSD, Docker",
  installEstimate: "2–5 hari kerja",
  accentToken: "indigo",
  bentoSpan: "normal",
  demoEnabled: true,
  demoUrl: "/demo/",
  demoAccountEmail: "",
  demoAccountPassword: "",
  clearDemoPassword: false,
  demoAccountPasswordConfigured: false,
  demoNotes: "",
  status: "PUBLISHED",
  sortOrder: 0,
};

export default function AdminProductsPage() {
  const [products, setProducts] = React.useState<ProductRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState(EMPTY_FORM);
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/products");
      const data = await res.json();
      setProducts(data.products || []);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  };

  const openEdit = (p: ProductRow) => {
    setEditingId(p.id);
    setForm({
      slug: p.slug,
      name: p.name,
      caseStudySublabel: p.caseStudySublabel || "",
      category: p.category,
      shortSummary: p.shortSummary,
      fullDescription: p.fullDescription,
      featuresText: p.features.join("\n"),
      techStackText: p.techStack.join(", "),
      serverRequirements: p.serverRequirements,
      installEstimate: p.installEstimate,
      accentToken: p.accentToken,
      bentoSpan: p.bentoSpan,
      demoEnabled: p.demoEnabled,
      demoUrl: p.demoUrl,
      demoAccountEmail: p.demoAccountEmail || "",
      demoAccountPassword: "",
      clearDemoPassword: false,
      demoAccountPasswordConfigured: Boolean(p.demoAccountPasswordConfigured),
      demoNotes: p.demoNotes || "",
      status: p.status,
      sortOrder: p.sortOrder,
    });
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        slug: form.slug,
        name: form.name,
        caseStudySublabel: form.caseStudySublabel || null,
        category: form.category,
        shortSummary: form.shortSummary,
        fullDescription: form.fullDescription,
        features: form.featuresText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        techStack: form.techStackText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        serverRequirements: form.serverRequirements,
        installEstimate: form.installEstimate,
        accentToken: form.accentToken,
        bentoSpan: form.bentoSpan,
        demoEnabled: form.demoEnabled,
        demoUrl: form.demoUrl,
        demoAccountEmail: form.demoAccountEmail,
        demoNotes: form.demoNotes,
        ...(form.clearDemoPassword
          ? { clearDemoPassword: true }
          : form.demoAccountPassword.trim()
          ? { demoAccountPassword: form.demoAccountPassword }
          : {}),
        status: form.status,
        sortOrder: Number(form.sortOrder) || 0,
      };

      const url = editingId ? `/api/admin/products/${editingId}` : "/api/admin/products";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan produk.");

      toast.success(editingId ? "Produk diperbarui." : "Produk baru ditambahkan.");
      setDialogOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Hapus produk "${name}"?`)) return;
    const res = await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Produk dihapus.");
      await load();
    } else {
      toast.error("Gagal menghapus produk.");
    }
  };

  const toggleDemo = async (p: ProductRow) => {
    const res = await fetch(`/api/admin/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ demoEnabled: !p.demoEnabled }),
    });
    if (res.ok) {
      toast.success(`Demo ${p.slug} ${!p.demoEnabled ? "diaktifkan" : "dinonaktifkan"}.`);
      await load();
    }
  };

  return (
    <AdminShell
      title="Manajemen Produk & Demo"
      subtitle="Atur katalog sistem, URL demo (path internal atau subdomain), dan status publikasi."
    >
      <div className="flex items-center justify-between gap-4 mb-6">
        <p className="text-sm text-muted-foreground">
          Total <strong className="text-foreground">{products.length}</strong> produk terdaftar.
        </p>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Tambah Produk
        </Button>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center text-muted-foreground gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" /> Memuat produk...
        </div>
      ) : (
        <Table label="Daftar produk">
          <TableHeader>
            <TableRow>
              <TableHead>Urutan</TableHead>
              <TableHead>Produk</TableHead>
              <TableHead>Kategori</TableHead>
              <TableHead>URL Demo</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Demo Aktif</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-mono text-xs">{p.sortOrder}</TableCell>
                <TableCell>
                  <div className="font-semibold text-foreground">{p.name}</div>
                  <div className="font-mono text-[11px] text-muted-foreground">{p.slug}</div>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{p.category}</Badge>
                </TableCell>
                <TableCell className="font-mono text-xs">
                  <a
                    href={p.demoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-cyan-600 dark:text-cyan-400 hover:underline"
                  >
                    {p.demoUrl}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </TableCell>
                <TableCell>
                  <Badge variant={p.status === "PUBLISHED" ? "cyan" : "warning"}>
                    {p.status}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Switch
                    checked={p.demoEnabled}
                    onCheckedChange={() => toggleDemo(p)}
                    aria-label={`Aktifkan demo ${p.name}`}
                  />
                </TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  <Button variant="ghost" size="icon" onClick={() => openEdit(p)} aria-label={`Edit ${p.name}`}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(p.id, p.name)}
                    aria-label={`Hapus ${p.name}`}
                    className="text-rose-500 hover:text-rose-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Produk" : "Tambah Produk Baru"}</DialogTitle>
            <DialogDescription>
              Perubahan langsung tampil di halaman katalog dan detail produk.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="p-slug">Slug URL</Label>
                <Input
                  id="p-slug"
                  required
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  placeholder="hrms"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-cat">Kategori</Label>
                <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                  <SelectTrigger id="p-cat">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SDM & Operasional">SDM & Operasional</SelectItem>
                    <SelectItem value="Pendidikan">Pendidikan</SelectItem>
                    <SelectItem value="Bisnis & F&B">Bisnis & F&B</SelectItem>
                    <SelectItem value="Workflow">Workflow</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="p-name">Nama Komersial Produk</Label>
              <Input
                id="p-name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="p-sub">Sublabel Studi Kasus (Opsional)</Label>
                <Input
                  id="p-sub"
                  value={form.caseStudySublabel}
                  onChange={(e) => setForm({ ...form, caseStudySublabel: e.target.value })}
                  placeholder="Mis. Portal Arsip, Persuratan & KPI"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-demo">URL Live Demo (Path / Subdomain)</Label>
                <Input
                  id="p-demo"
                  required
                  value={form.demoUrl}
                  onChange={(e) => setForm({ ...form, demoUrl: e.target.value })}
                  placeholder="/demo/hrms atau https://hrms.educatech.my.id"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="p-short">Ringkasan Singkat</Label>
              <Textarea
                id="p-short"
                required
                value={form.shortSummary}
                onChange={(e) => setForm({ ...form, shortSummary: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="p-full">Deskripsi Lengkap</Label>
              <Textarea
                id="p-full"
                required
                value={form.fullDescription}
                onChange={(e) => setForm({ ...form, fullDescription: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="p-tech">Tech Stack (pisahkan dengan koma)</Label>
                <Input
                  id="p-tech"
                  value={form.techStackText}
                  onChange={(e) => setForm({ ...form, techStackText: e.target.value })}
                  placeholder="Next.js, Prisma, PostgreSQL"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-est">Estimasi Instalasi</Label>
                <Input
                  id="p-est"
                  value={form.installEstimate}
                  onChange={(e) => setForm({ ...form, installEstimate: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="p-feat">Fitur Utama (satu baris per fitur)</Label>
              <Textarea
                id="p-feat"
                value={form.featuresText}
                onChange={(e) => setForm({ ...form, featuresText: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 items-end">
              <div className="space-y-1.5">
                <Label htmlFor="p-status">Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger id="p-status"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PUBLISHED">PUBLISHED</SelectItem>
                    <SelectItem value="DRAFT">DRAFT</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-accent">Aksen</Label>
                <Select value={form.accentToken} onValueChange={(v) => setForm({ ...form, accentToken: v })}>
                  <SelectTrigger id="p-accent"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="indigo">Indigo</SelectItem>
                    <SelectItem value="violet">Violet</SelectItem>
                    <SelectItem value="cyan">Cyan</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-span">Bento Span</Label>
                <Select value={form.bentoSpan} onValueChange={(v) => setForm({ ...form, bentoSpan: v })}>
                  <SelectTrigger id="p-span"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="normal">Normal</SelectItem>
                    <SelectItem value="wide">Wide (2 col)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-sort">Urutan</Label>
                <Input
                  id="p-sort"
                  type="number"
                  value={form.sortOrder}
                  onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <Switch
                id="p-demo-en"
                checked={form.demoEnabled}
                onCheckedChange={(checked) => setForm({ ...form, demoEnabled: checked })}
              />
              <Label htmlFor="p-demo-en">Tampilkan tombol Coba Live Demo</Label>
            </div>

            <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-4 space-y-3">
              <div>
                <p className="text-xs font-semibold text-foreground">
                  Kredensial Akun Demo (Otomatis Dikirim via Email SMTP)
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Kosongkan untuk memakai akun demo default bawaan (atau mode tanpa login untuk Qur&apos;an Learning).
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="p-demo-email" className="text-xs">Email Login Demo</Label>
                  <Input
                    id="p-demo-email"
                    value={form.demoAccountEmail}
                    onChange={(e) => setForm({ ...form, demoAccountEmail: e.target.value })}
                    placeholder="admin.demo@educatech.my.id"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="p-demo-pass" className="text-xs">
                    Password Demo {form.demoAccountPasswordConfigured && !form.clearDemoPassword ? "(Tersimpan)" : ""}
                  </Label>
                  <Input
                    id="p-demo-pass"
                    type="password"
                    value={form.demoAccountPassword}
                    onChange={(e) =>
                      setForm({ ...form, demoAccountPassword: e.target.value, clearDemoPassword: false })
                    }
                    placeholder={
                      form.demoAccountPasswordConfigured && !form.clearDemoPassword
                        ? "Kosongkan jika tidak diubah"
                        : "Default DEMO_DEFAULT_PASSWORD"
                    }
                    autoComplete="new-password"
                  />
                  {form.demoAccountPasswordConfigured && !form.clearDemoPassword && (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, clearDemoPassword: true })}
                      className="text-[11px] text-rose-500 hover:underline"
                    >
                      Hapus password khusus (kembali ke default)
                    </button>
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-demo-notes" className="text-xs">Catatan Tambahan di Email Demo (Opsional)</Label>
                <Input
                  id="p-demo-notes"
                  value={form.demoNotes}
                  onChange={(e) => setForm({ ...form, demoNotes: e.target.value })}
                  placeholder="Mis. Role akun adalah Superadmin, silakan coba modul payroll..."
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Batal</Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Simpan Produk
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
