"use client";

import * as React from "react";
import { toast } from "sonner";
import { Loader2, Plus, Save, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateId } from "@/lib/utils";

interface SettingsData {
  brandName: string;
  domain: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  contactEmail: string;
  whatsappNumber: string;
  githubUrl: string;
  linkedinUrl: string;
  instagramUrl: string;
  websiteUrl: string;
  priceDisplayMode: "SHOW_PRICE" | "CONTACT_FOR_PRICE" | "AUTO";
  paymentMode: "mock" | "production";
  footerNote: string;
}

interface EmailLogRow {
  id: string;
  invoiceNumber: string | null;
  templateType: string;
  recipient: string;
  subject: string;
  provider: string;
  status: string;
  errorMessage: string | null;
  createdAt: string;
}

interface FaqRow {
  id: string;
  question: string;
  answer: string;
  sortOrder: number;
  isActive: boolean;
}

export default function AdminSettingsPage() {
  const [settings, setSettings] = React.useState<SettingsData | null>(null);
  const [emailLogs, setEmailLogs] = React.useState<EmailLogRow[]>([]);
  const [faqs, setFaqs] = React.useState<FaqRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  const [newFaqQ, setNewFaqQ] = React.useState("");
  const [newFaqA, setNewFaqA] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/settings");
      const data = await res.json();
      setSettings(data.settings);
      setEmailLogs(data.emailLogs || []);
      setFaqs(data.faqs || []);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan.");
      toast.success("Pengaturan situs berhasil disimpan.");
      setSettings(data.settings);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/faqs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: newFaqQ,
        answer: newFaqA,
        sortOrder: faqs.length + 1,
        isActive: true,
      }),
    });
    if (res.ok) {
      toast.success("FAQ ditambahkan.");
      setNewFaqQ("");
      setNewFaqA("");
      await load();
    } else {
      toast.error("Periksa panjang pertanyaan & jawaban FAQ.");
    }
  };

  const handleDeleteFaq = async (id: string) => {
    if (!window.confirm("Hapus FAQ ini?")) return;
    const res = await fetch(`/api/admin/faqs/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("FAQ dihapus.");
      await load();
    }
  };

  return (
    <AdminShell
      title="FAQ, Pengaturan Situs & Log Email"
      subtitle="Ubah identitas brand, kontak, mode pembayaran, FAQ, dan pantau pengiriman email."
    >
      {loading || !settings ? (
        <div className="py-16 flex justify-center text-muted-foreground gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" /> Memuat pengaturan...
        </div>
      ) : (
        <Tabs defaultValue="general">
          <TabsList>
            <TabsTrigger value="general">Identitas & Pembayaran</TabsTrigger>
            <TabsTrigger value="faq">FAQ ({faqs.length})</TabsTrigger>
            <TabsTrigger value="email">Log Email ({emailLogs.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="general">
            <Card>
              <CardHeader>
                <CardTitle>Identitas Personal Brand & Konfigurasi Global</CardTitle>
                <CardDescription>
                  Semua perubahan langsung tercermin di halaman landing, footer, checkout, dan template email.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveSettings} className="space-y-5 max-w-3xl">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="s-brand">Nama Brand</Label>
                      <Input
                        id="s-brand"
                        value={settings.brandName}
                        onChange={(e) => setSettings({ ...settings, brandName: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="s-domain">Domain Utama</Label>
                      <Input
                        id="s-domain"
                        value={settings.domain}
                        onChange={(e) => setSettings({ ...settings, domain: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="s-tagline">Tagline</Label>
                    <Input
                      id="s-tagline"
                      value={settings.tagline}
                      onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="s-ht">Judul Hero</Label>
                    <Input
                      id="s-ht"
                      value={settings.heroTitle}
                      onChange={(e) => setSettings({ ...settings, heroTitle: e.target.value })}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="s-hs">Subjudul Hero</Label>
                    <Textarea
                      id="s-hs"
                      value={settings.heroSubtitle}
                      onChange={(e) => setSettings({ ...settings, heroSubtitle: e.target.value })}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="s-email">Email Kontak</Label>
                      <Input
                        id="s-email"
                        type="email"
                        value={settings.contactEmail}
                        onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="s-wa">Nomor WhatsApp (Format 628...)</Label>
                      <Input
                        id="s-wa"
                        value={settings.whatsappNumber}
                        onChange={(e) => setSettings({ ...settings, whatsappNumber: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="s-gh">GitHub URL</Label>
                      <Input
                        id="s-gh"
                        value={settings.githubUrl}
                        onChange={(e) => setSettings({ ...settings, githubUrl: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="s-li">LinkedIn URL</Label>
                      <Input
                        id="s-li"
                        value={settings.linkedinUrl}
                        onChange={(e) => setSettings({ ...settings, linkedinUrl: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="s-pmode">Mode Pembayaran</Label>
                      <Select
                        value={settings.paymentMode}
                        onValueChange={(v) =>
                          setSettings({ ...settings, paymentMode: v as "mock" | "production" })
                        }
                      >
                        <SelectTrigger id="s-pmode"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="mock">Sandbox / Mock (Uji Coba Lokal)</SelectItem>
                          <SelectItem value="production">Production (Midtrans Snap)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="s-prmode">Mode Tampilan Harga Global</Label>
                      <Select
                        value={settings.priceDisplayMode}
                        onValueChange={(v) =>
                          setSettings({
                            ...settings,
                            priceDisplayMode: v as SettingsData["priceDisplayMode"],
                          })
                        }
                      >
                        <SelectTrigger id="s-prmode"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="AUTO">Otomatis (Per Paket)</SelectItem>
                          <SelectItem value="SHOW_PRICE">Tampilkan Harga</SelectItem>
                          <SelectItem value="CONTACT_FOR_PRICE">Semua &ldquo;Hubungi untuk Harga&rdquo;</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <Button type="submit" size="lg" disabled={saving}>
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    Simpan Pengaturan
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="faq" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Tambah FAQ Baru</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAddFaq} className="space-y-3 max-w-2xl">
                  <Input
                    required
                    placeholder="Pertanyaan..."
                    value={newFaqQ}
                    onChange={(e) => setNewFaqQ(e.target.value)}
                  />
                  <Textarea
                    required
                    placeholder="Jawaban lengkap..."
                    value={newFaqA}
                    onChange={(e) => setNewFaqA(e.target.value)}
                  />
                  <Button type="submit" size="sm">
                    <Plus className="h-4 w-4" /> Tambah FAQ
                  </Button>
                </form>
              </CardContent>
            </Card>

            <div className="space-y-3">
              {faqs.map((faq) => (
                <div
                  key={faq.id}
                  className="rounded-2xl border border-border bg-card p-5 flex items-start justify-between gap-4"
                >
                  <div>
                    <p className="font-semibold text-foreground text-sm">{faq.question}</p>
                    <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">{faq.answer}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDeleteFaq(faq.id)}
                    aria-label="Hapus FAQ"
                    className="text-rose-500 shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="email">
            <Table label="Log pengiriman email">
              <TableHeader>
                <TableRow>
                  <TableHead>Waktu</TableHead>
                  <TableHead>Invoice</TableHead>
                  <TableHead>Template</TableHead>
                  <TableHead>Tujuan</TableHead>
                  <TableHead>Provider</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {emailLogs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      Belum ada riwayat pengiriman email.
                    </TableCell>
                  </TableRow>
                ) : (
                  emailLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-xs whitespace-nowrap">
                        {formatDateId(log.createdAt, true)}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{log.invoiceNumber || "-"}</TableCell>
                      <TableCell className="font-mono text-xs">{log.templateType}</TableCell>
                      <TableCell className="text-xs">{log.recipient}</TableCell>
                      <TableCell className="uppercase font-mono text-[11px]">{log.provider}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            log.status === "SENT"
                              ? "cyan"
                              : log.status === "FAILED"
                              ? "destructive"
                              : "warning"
                          }
                        >
                          {log.status}
                        </Badge>
                        {log.errorMessage && (
                          <div className="text-[10px] text-rose-500 mt-0.5 max-w-xs truncate">
                            {log.errorMessage}
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TabsContent>
        </Tabs>
      )}
    </AdminShell>
  );
}
