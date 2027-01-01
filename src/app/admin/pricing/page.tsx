"use client";

import * as React from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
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
import { formatRupiah, PACKAGE_TYPE_LABELS } from "@/lib/utils";

interface PricingRow {
  id: string;
  productId: string | null;
  product: { id: string; name: string; slug: string } | null;
  name: string;
  type: string;
  description: string;
  priceIdr: number;
  compareAtPrice: number | null;
  isPriceVisible: boolean;
  deliveryEstimate: string;
  benefits: string[];
  isRecommended: boolean;
  isActive: boolean;
  sortOrder: number;
}

const EMPTY_PKG = {
  productId: "GLOBAL",
  name: "",
  type: "INSTALLATION",
  description: "",
  priceIdr: 0,
  compareAtPrice: "",
  isPriceVisible: true,
  deliveryEstimate: "2–5 hari kerja",
  benefitsText: "",
  isRecommended: false,
  isActive: true,
  sortOrder: 0,
};

export default function AdminPricingPage() {
  const [packages, setPackages] = React.useState<PricingRow[]>([]);
  const [products, setProducts] = React.useState<Array<{ id: string; name: string; slug: string }>>([]);
  const [loading, setLoading] = React.useState(true);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState(EMPTY_PKG);
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/pricing");
      const data = await res.json();
      setPackages(data.packages || []);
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
    setForm(EMPTY_PKG);
    setDialogOpen(true);
  };

  const openEdit = (pkg: PricingRow) => {
    setEditingId(pkg.id);
    setForm({
      productId: pkg.productId || "GLOBAL",
      name: pkg.name,
      type: pkg.type,
      description: pkg.description,
      priceIdr: pkg.priceIdr,
      compareAtPrice: pkg.compareAtPrice ? String(pkg.compareAtPrice) : "",
      isPriceVisible: pkg.isPriceVisible,
      deliveryEstimate: pkg.deliveryEstimate,
      benefitsText: pkg.benefits.join("\n"),
      isRecommended: pkg.isRecommended,
      isActive: pkg.isActive,
      sortOrder: pkg.sortOrder,
    });
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        productId: form.productId === "GLOBAL" ? null : form.productId,
        name: form.name,
        type: form.type,
        description: form.description,
        priceIdr: Number(form.priceIdr) || 0,
        compareAtPrice: form.compareAtPrice ? Number(form.compareAtPrice) : null,
        isPriceVisible: form.isPriceVisible,
        deliveryEstimate: form.deliveryEstimate,
        benefits: form.benefitsText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        isRecommended: form.isRecommended,
        isActive: form.isActive,
        sortOrder: Number(form.sortOrder) || 0,
      };
      const url = editingId ? `/api/admin/pricing/${editingId}` : "/api/admin/pricing";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan paket.");
      toast.success(editingId ? "Paket harga diperbarui." : "Paket harga dibuat.");
      setDialogOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  };

  const toggleVisibility = async (pkg: PricingRow) => {
    const res = await fetch(`/api/admin/pricing/${pkg.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPriceVisible: !pkg.isPriceVisible }),
    });
    if (res.ok) {
      toast.success(
        !pkg.isPriceVisible
          ? `Harga "${pkg.name}" ditampilkan.`
          : `"${pkg.name}" diubah ke "Hubungi untuk Harga".`
      );
      await load();
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Hapus paket "${name}"?`)) return;
    const res = await fetch(`/api/admin/pricing/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Paket dihapus.");
      await load();
    }
  };

  return (
    <AdminShell
      title="Manajemen Harga & Paket"
      subtitle="Atur harga lisensi, instalasi, kustomisasi, add-on, harga coret, dan mode Hubungi untuk Harga."
    >
      <div className="flex items-center justify-between gap-4 mb-6">
        <p className="text-sm text-muted-foreground">
          Total <strong className="text-foreground">{packages.length}</strong> paket harga & layanan.
        </p>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Tambah Paket
        </Button>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center text-muted-foreground gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" /> Memuat paket...
        </div>
      ) : (
        <Table label="Daftar paket harga">
          <TableHeader>
            <TableRow>
              <TableHead>Paket & Scope</TableHead>
              <TableHead>Tipe</TableHead>
              <TableHead>Harga (IDR)</TableHead>
              <TableHead>Tampilkan Harga</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {packages.map((pkg) => (
              <TableRow key={pkg.id}>
                <TableCell>
                  <div className="font-semibold text-foreground">{pkg.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {pkg.product ? `Produk: ${pkg.product.slug}` : "Paket Global / Umum"}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{PACKAGE_TYPE_LABELS[pkg.type] || pkg.type}</Badge>
                </TableCell>
                <TableCell className="font-mono text-xs whitespace-nowrap">
                  <div className="font-semibold text-foreground">{formatRupiah(pkg.priceIdr)}</div>
                  {pkg.compareAtPrice && pkg.compareAtPrice > pkg.priceIdr && (
                    <div className="text-muted-foreground line-through">
                      {formatRupiah(pkg.compareAtPrice)}
                    </div>
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={pkg.isPriceVisible}
                      onCheckedChange={() => toggleVisibility(pkg)}
                      aria-label={`Tampilkan harga ${pkg.name}`}
                    />
                    <span className="text-[11px] text-muted-foreground">
                      {pkg.isPriceVisible && pkg.priceIdr > 0 ? "Publik" : "Hubungi"}
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant={pkg.isActive ? "cyan" : "outline"}>
                    {pkg.isActive ? "Aktif" : "Nonaktif"}
                  </Badge>
                </TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  <Button variant="ghost" size="icon" onClick={() => openEdit(pkg)} aria-label={`Edit ${pkg.name}`}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(pkg.id, pkg.name)}
                    aria-label={`Hapus ${pkg.name}`}
                    className="text-rose-500"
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
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Paket Harga" : "Tambah Paket Harga"}</DialogTitle>
            <DialogDescription>
              Set harga 0 atau matikan sakelar &ldquo;Tampilkan Harga&rdquo; untuk menampilkan tombol Hubungi untuk Harga.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="pkg-scope">Produk Terkait</Label>
                <Select value={form.productId} onValueChange={(v) => setForm({ ...form, productId: v })}>
                  <SelectTrigger id="pkg-scope"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GLOBAL">Global / Layanan Umum</SelectItem>
                    {products.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pkg-type">Tipe Paket</Label>
                <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                  <SelectTrigger id="pkg-type"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LICENSE">Lisensi</SelectItem>
                    <SelectItem value="INSTALLATION">Instalasi</SelectItem>
                    <SelectItem value="CUSTOMIZATION">Kustomisasi</SelectItem>
                    <SelectItem value="ADDON">Add-on</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pkg-name">Nama Paket</Label>
              <Input
                id="pkg-name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pkg-desc">Deskripsi</Label>
              <Textarea
                id="pkg-desc"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="pkg-price">Harga (IDR)</Label>
                <Input
                  id="pkg-price"
                  type="number"
                  min={0}
                  value={form.priceIdr}
                  onChange={(e) => setForm({ ...form, priceIdr: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pkg-compare">Harga Coret (Opsional)</Label>
                <Input
                  id="pkg-compare"
                  type="number"
                  min={0}
                  value={form.compareAtPrice}
                  onChange={(e) => setForm({ ...form, compareAtPrice: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pkg-est">Estimasi Pengerjaan</Label>
                <Input
                  id="pkg-est"
                  value={form.deliveryEstimate}
                  onChange={(e) => setForm({ ...form, deliveryEstimate: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pkg-ben">Benefit (satu baris per poin)</Label>
              <Textarea
                id="pkg-ben"
                value={form.benefitsText}
                onChange={(e) => setForm({ ...form, benefitsText: e.target.value })}
              />
            </div>

            <div className="flex flex-wrap gap-6 pt-1">
              <div className="flex items-center gap-2">
                <Switch
                  id="pkg-vis"
                  checked={form.isPriceVisible}
                  onCheckedChange={(c) => setForm({ ...form, isPriceVisible: c })}
                />
                <Label htmlFor="pkg-vis">Tampilkan Harga</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="pkg-rec"
                  checked={form.isRecommended}
                  onCheckedChange={(c) => setForm({ ...form, isRecommended: c })}
                />
                <Label htmlFor="pkg-rec">Rekomendasi</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="pkg-act"
                  checked={form.isActive}
                  onCheckedChange={(c) => setForm({ ...form, isActive: c })}
                />
                <Label htmlFor="pkg-act">Aktif</Label>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Batal</Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Simpan Paket
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
