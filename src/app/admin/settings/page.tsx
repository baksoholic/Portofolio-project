"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Plus,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  Users,
  AlertCircle,
} from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { EmailDesignPreview } from "@/components/admin/email-design-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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
  demoGateEnabled: boolean;
  footerNote: string;
}

interface SmtpConfigState {
  smtpEnabled: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPassConfigured: boolean;
  smtpFromName: string;
  smtpFromEmail: string;
  emailTheme: "editorial" | "dark";
  envSmtpFallbackReady: boolean;
  envResendFallbackReady: boolean;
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
  const [smtp, setSmtp] = React.useState<SmtpConfigState | null>(null);
  const [smtpPassInput, setSmtpPassInput] = React.useState("");
  const [showSmtpPass, setShowSmtpPass] = React.useState(false);
  const [clearSmtpPass, setClearSmtpPass] = React.useState(false);
  const [testEmailTo, setTestEmailTo] = React.useState("");
  const [testingSmtp, setTestingSmtp] = React.useState(false);
  const [testResult, setTestResult] = React.useState<{ ok: boolean; message: string } | null>(null);
  const [demoLeadsCount, setDemoLeadsCount] = React.useState(0);

  const [emailLogs, setEmailLogs] = React.useState<EmailLogRow[]>([]);
  const [faqs, setFaqs] = React.useState<FaqRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [savingSmtp, setSavingSmtp] = React.useState(false);

  const [newFaqQ, setNewFaqQ] = React.useState("");
  const [newFaqA, setNewFaqA] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/settings");
      const data = await res.json();
      setSettings(data.settings);
      setSmtp(data.smtpConfig);
      setEmailLogs(data.emailLogs || []);
      setFaqs(data.faqs || []);
      setDemoLeadsCount(data.demoLeadsCount || 0);
      if (data.settings?.contactEmail && !testEmailTo) {
        setTestEmailTo(data.settings.contactEmail);
      }
    } finally {
      setLoading(false);
    }
  }, [testEmailTo]);

  React.useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      if (data.smtpConfig) setSmtp(data.smtpConfig);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSmtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings || !smtp) return;
    setSavingSmtp(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...settings,
          smtpEnabled: smtp.smtpEnabled,
          smtpHost: smtp.smtpHost,
          smtpPort: Number(smtp.smtpPort) || 587,
          smtpSecure: smtp.smtpSecure,
          smtpUser: smtp.smtpUser,
          smtpFromName: smtp.smtpFromName,
          smtpFromEmail: smtp.smtpFromEmail,
          ...(smtpPassInput.trim() ? { smtpPass: smtpPassInput } : {}),
          ...(clearSmtpPass ? { clearSmtpPass: true } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan konfigurasi SMTP.");
      setSettings(data.settings);
      setSmtp(data.smtpConfig);
      setSmtpPassInput("");
      setClearSmtpPass(false);
      toast.success("Pengaturan Gmail / SMTP berhasil disimpan.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan SMTP.");
    } finally {
      setSavingSmtp(false);
    }
  };

  const handleTestSmtp = async () => {
    if (!smtp) return;
    if (!testEmailTo.trim()) {
      toast.error("Masukkan alamat email tujuan tes terlebih dahulu.");
      return;
    }
    setTestingSmtp(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/admin/settings/test-smtp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toEmail: testEmailTo.trim(),
          host: smtp.smtpHost,
          port: Number(smtp.smtpPort) || 587,
          secure: smtp.smtpSecure,
          user: smtp.smtpUser,
          ...(smtpPassInput.trim() ? { pass: smtpPassInput } : {}),
          fromName: smtp.smtpFromName,
          fromEmail: smtp.smtpFromEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setTestResult({ ok: false, message: data.error || "Tes koneksi SMTP gagal." });
        toast.error(data.error || "Tes SMTP gagal.");
      } else {
        setTestResult({ ok: true, message: data.message });
        toast.success(data.message);
      }
      // Reload email logs so SMTP_TEST appears immediately
      const logRes = await fetch("/api/admin/settings");
      if (logRes.ok) {
        const logData = await logRes.json();
        setEmailLogs(logData.emailLogs || []);
      }
    } catch {
      setTestResult({ ok: false, message: "Tidak dapat menghubungi server untuk tes SMTP." });
    } finally {
      setTestingSmtp(false);
    }
  };

  const handleSaveEmailTheme = async (theme: "editorial" | "dark") => {
    if (!settings || !smtp) return;
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...settings,
        emailTheme: theme,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Gagal menyimpan tema email.");
      return;
    }
    setSettings(data.settings);
    if (data.smtpConfig) setSmtp(data.smtpConfig);
    toast.success(`Tema email diubah ke ${theme === "dark" ? "Full Dark Obsidian" : "Editorial Hybrid"}.`);
  };

  const applyGmailPreset = (mode: "587" | "465") => {
    if (!smtp) return;
    setSmtp({
      ...smtp,
      smtpHost: "smtp.gmail.com",
      smtpPort: mode === "465" ? 465 : 587,
      smtpSecure: mode === "465",
    });
    toast.info(`Preset Gmail SMTP (${mode === "465" ? "465 SSL" : "587 STARTTLS"}) diterapkan.`);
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
      title="Pengaturan Master, SMTP Gmail & FAQ"
      subtitle="Kelola identitas brand, SMTP Gmail untuk pengiriman password demo otomatis, FAQ, dan log email."
    >
      {loading || !settings || !smtp ? (
        <div className="py-16 flex justify-center text-muted-foreground gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" /> Memuat pengaturan...
        </div>
      ) : (
        <Tabs defaultValue="general">
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="general">Identitas & Pembayaran</TabsTrigger>
            <TabsTrigger value="smtp">SMTP Gmail & Demo Gate</TabsTrigger>
            <TabsTrigger value="email-design">Desain Email</TabsTrigger>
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

          <TabsContent value="smtp" className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Mail className="h-5 w-5 text-cyan-500" />
                      Konfigurasi SMTP Gmail &amp; Gerbang Demo
                    </CardTitle>
                    <CardDescription className="mt-1">
                      Digunakan untuk mengirim password demo otomatis dari pop-up permintaan demo, serta seluruh notifikasi invoice &amp; pembayaran. App Password disimpan terenkripsi (AES-256-GCM).
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        smtp.smtpEnabled && smtp.smtpUser && smtp.smtpPassConfigured
                          ? "cyan"
                          : smtp.envSmtpFallbackReady || smtp.envResendFallbackReady
                          ? "default"
                          : "warning"
                      }
                    >
                      {smtp.smtpEnabled && smtp.smtpUser && smtp.smtpPassConfigured
                        ? "SMTP Master Aktif"
                        : smtp.envSmtpFallbackReady
                        ? "Fallback .env SMTP"
                        : smtp.envResendFallbackReady
                        ? "Fallback Resend"
                        : "Mode Preview"}
                    </Badge>
                    <Button variant="outline" size="sm" asChild>
                      <Link href="/admin/demo-leads">
                        <Users className="h-3.5 w-3.5" />
                        Leads Demo ({demoLeadsCount})
                      </Link>
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-6">
                <form onSubmit={handleSaveSmtp} className="space-y-5 max-w-3xl">
                  {/* Toggles */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-background/60 p-4">
                      <div>
                        <Label htmlFor="smtp-gate" className="text-sm font-semibold">
                          Wajib Form Pop-up Demo
                        </Label>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Pengunjung harus isi Nama, Email, Kontak &amp; Lembaga untuk menerima password demo.
                        </p>
                      </div>
                      <Switch
                        id="smtp-gate"
                        checked={settings.demoGateEnabled}
                        onCheckedChange={(checked) =>
                          setSettings({ ...settings, demoGateEnabled: checked })
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-background/60 p-4">
                      <div>
                        <Label htmlFor="smtp-enabled" className="text-sm font-semibold">
                          Aktifkan SMTP Master
                        </Label>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Prioritaskan akun Gmail/SMTP ini dibanding konfigurasi `.env`.
                        </p>
                      </div>
                      <Switch
                        id="smtp-enabled"
                        checked={smtp.smtpEnabled}
                        onCheckedChange={(checked) =>
                          setSmtp({ ...smtp, smtpEnabled: checked })
                        }
                      />
                    </div>
                  </div>

                  {/* Quick Gmail Presets */}
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-indigo-500/20 bg-indigo-500/5 px-4 py-3">
                    <span className="text-xs font-medium text-foreground mr-1">Preset cepat:</span>
                    <Button type="button" size="sm" variant="outline" onClick={() => applyGmailPreset("587")}>
                      Gmail 587 (STARTTLS)
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => applyGmailPreset("465")}>
                      Gmail 465 (SSL)
                    </Button>
                  </div>

                  {/* Host, Port, Secure */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
                    <div className="space-y-1.5 sm:col-span-6">
                      <Label htmlFor="smtp-host">SMTP Host</Label>
                      <Input
                        id="smtp-host"
                        value={smtp.smtpHost}
                        onChange={(e) => setSmtp({ ...smtp, smtpHost: e.target.value })}
                        placeholder="smtp.gmail.com"
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-3">
                      <Label htmlFor="smtp-port">Port</Label>
                      <Input
                        id="smtp-port"
                        type="number"
                        value={smtp.smtpPort}
                        onChange={(e) => {
                          const port = Number(e.target.value) || 587;
                          setSmtp({
                            ...smtp,
                            smtpPort: port,
                            smtpSecure: port === 465 ? true : port === 587 ? false : smtp.smtpSecure,
                          });
                        }}
                      />
                    </div>
                    <div className="sm:col-span-3 flex items-center gap-2.5 h-10 rounded-lg border border-border px-3">
                      <Switch
                        id="smtp-secure"
                        checked={smtp.smtpSecure}
                        onCheckedChange={(checked) => setSmtp({ ...smtp, smtpSecure: checked })}
                      />
                      <Label htmlFor="smtp-secure" className="text-xs cursor-pointer">
                        SSL/TLS (465)
                      </Label>
                    </div>
                  </div>

                  {/* Gmail User & App Password */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="smtp-user">Alamat Email Gmail / SMTP User</Label>
                      <Input
                        id="smtp-user"
                        type="email"
                        value={smtp.smtpUser}
                        onChange={(e) => setSmtp({ ...smtp, smtpUser: e.target.value })}
                        placeholder="namaanda@gmail.com"
                        autoComplete="off"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="smtp-pass">App Password Gmail (16 karakter)</Label>
                        {smtp.smtpPassConfigured && !clearSmtpPass && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono text-cyan-500">
                            <ShieldCheck className="h-3 w-3" /> Tersimpan
                          </span>
                        )}
                      </div>
                      <div className="relative">
                        <Input
                          id="smtp-pass"
                          type={showSmtpPass ? "text" : "password"}
                          value={smtpPassInput}
                          onChange={(e) => {
                            setSmtpPassInput(e.target.value);
                            if (clearSmtpPass) setClearSmtpPass(false);
                          }}
                          placeholder={
                            smtp.smtpPassConfigured && !clearSmtpPass
                              ? "Kosongkan jika tidak ingin mengubah"
                              : "xxxx xxxx xxxx xxxx"
                          }
                          autoComplete="new-password"
                          className="pr-10 font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => setShowSmtpPass((v) => !v)}
                          aria-label={showSmtpPass ? "Sembunyikan password" : "Tampilkan password"}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        >
                          {showSmtpPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      {smtp.smtpPassConfigured && !clearSmtpPass && (
                        <button
                          type="button"
                          onClick={() => setClearSmtpPass(true)}
                          className="text-[11px] text-rose-500 hover:underline"
                        >
                          Hapus App Password tersimpan
                        </button>
                      )}
                      {clearSmtpPass && (
                        <p className="text-[11px] text-amber-500">
                          App Password akan dihapus saat Anda klik Simpan.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Sender Name & Email */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="smtp-from-name">Nama Pengirim</Label>
                      <Input
                        id="smtp-from-name"
                        value={smtp.smtpFromName}
                        onChange={(e) => setSmtp({ ...smtp, smtpFromName: e.target.value })}
                        placeholder="Educatech"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="smtp-from-email">Email Pengirim (Opsional)</Label>
                      <Input
                        id="smtp-from-email"
                        type="email"
                        value={smtp.smtpFromEmail}
                        onChange={(e) => setSmtp({ ...smtp, smtpFromEmail: e.target.value })}
                        placeholder="Kosongkan untuk pakai email akun Gmail"
                      />
                    </div>
                  </div>

                  {/* Panduan Gmail App Password */}
                  <div className="rounded-xl border border-border bg-secondary/35 p-4 text-xs text-muted-foreground space-y-1.5">
                    <p className="font-semibold text-foreground">
                      Panduan singkat App Password Gmail:
                    </p>
                    <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                      <li>Aktifkan <strong>Verifikasi 2 Langkah (2-Step Verification)</strong> di Akun Google Anda.</li>
                      <li>Buka halaman <strong>Google Account → Security → App Passwords</strong>.</li>
                      <li>Buat sandi aplikasi baru (mis. nama <em>Educatech SMTP</em>) lalu salin kode 16 karakter.</li>
                      <li>Tempel kode tersebut di kolom App Password (spasi otomatis dibersihkan).</li>
                    </ol>
                  </div>

                  <Button type="submit" size="lg" disabled={savingSmtp}>
                    {savingSmtp ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    Simpan Konfigurasi SMTP
                  </Button>
                </form>

                {/* Test SMTP Box */}
                <div className="border-t border-border pt-6 max-w-3xl space-y-3">
                  <h3 className="font-display text-sm font-semibold text-foreground">
                    Tes Koneksi &amp; Kirim Email Uji Coba
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Kirim email percobaan memakai input di atas (atau konfigurasi tersimpan jika kolom App Password dikosongkan).
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      type="email"
                      value={testEmailTo}
                      onChange={(e) => setTestEmailTo(e.target.value)}
                      placeholder="Email penerima tes (mis. emailpribadi@gmail.com)"
                      className="flex-1"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={handleTestSmtp}
                      disabled={testingSmtp}
                    >
                      {testingSmtp ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      Kirim Email Tes
                    </Button>
                  </div>
                  {testResult && (
                    <div
                      className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
                        testResult.ok
                          ? "border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300"
                          : "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300"
                      }`}
                    >
                      {testResult.ok ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      )}
                      <span>{testResult.message}</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="email-design">
            <EmailDesignPreview
              initialTheme={smtp.emailTheme || "editorial"}
              onSaveTheme={handleSaveEmailTheme}
            />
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
                  <TableHead>Kode / Invoice</TableHead>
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
                          <div className="text-[10px] text-rose-500 mt-0.5 max-w-xs truncate" title={log.errorMessage}>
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
