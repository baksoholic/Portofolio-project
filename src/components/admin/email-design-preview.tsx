"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  Loader2,
  Monitor,
  Palette,
  RefreshCw,
  Save,
  Smartphone,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type EmailThemeValue = "editorial" | "dark";

const TEMPLATES = [
  { id: "DEMO_ACCESS", label: "Akses Demo" },
  { id: "INVOICE_CREATED", label: "Invoice Baru" },
  { id: "PAYMENT_PAID", label: "Pembayaran Lunas" },
  { id: "PAYMENT_EXPIRED", label: "Kedaluwarsa" },
  { id: "PAYMENT_FAILED", label: "Gagal" },
  { id: "SMTP_TEST", label: "Tes SMTP" },
] as const;

interface EmailDesignPreviewProps {
  initialTheme: EmailThemeValue;
  onSaveTheme: (theme: EmailThemeValue) => Promise<void>;
}

export function EmailDesignPreview({ initialTheme, onSaveTheme }: EmailDesignPreviewProps) {
  const [selectedTheme, setSelectedTheme] = React.useState<EmailThemeValue>(initialTheme);
  const [activeTemplate, setActiveTemplate] = React.useState<string>("DEMO_ACCESS");
  const [viewport, setViewport] = React.useState<"desktop" | "mobile">("desktop");
  const [previewSubject, setPreviewSubject] = React.useState("");
  const [previewHtml, setPreviewHtml] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    setSelectedTheme(initialTheme);
  }, [initialTheme]);

  const loadPreview = React.useCallback(async (tpl: string, theme: EmailThemeValue) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/settings/email-preview?template=${encodeURIComponent(tpl)}&theme=${encodeURIComponent(theme)}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memuat preview.");
      setPreviewSubject(data.subject || "");
      setPreviewHtml(data.html || "");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memuat preview email.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadPreview(activeTemplate, selectedTheme);
  }, [activeTemplate, selectedTheme, loadPreview]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveTheme(selectedTheme);
    } finally {
      setSaving(false);
    }
  };

  const dirty = selectedTheme !== initialTheme;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Palette className="h-5 w-5 text-indigo-500" />
              Desain Branding &amp; Live Preview Email
            </CardTitle>
            <CardDescription className="mt-1">
              Seluruh template email otomatis memakai identitas brand, domain, kontak, dan WhatsApp dari pengaturan situs. Password demo disamarkan di preview ini.
            </CardDescription>
          </div>
          <Button onClick={handleSave} disabled={saving || !dirty} size="sm">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {dirty ? "Simpan Tema Email" : "Tema Aktif"}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Theme Selector Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {(
            [
              {
                id: "editorial" as const,
                title: "Editorial Hybrid",
                badge: "Rekomendasi",
                desc: "Header Obsidian beraksen Indigo→Cyan dengan body putih bersih. Paling rapi di Gmail, Outlook, dan saat invoice dicetak.",
                outer: "bg-zinc-200",
                card: "bg-white border-zinc-300",
                bodyLine: "bg-zinc-300",
              },
              {
                id: "dark" as const,
                title: "Full Dark Obsidian",
                badge: "Linear Style",
                desc: "Nuansa dark mode penuh serasi dengan tampilan utama website educatech.my.id.",
                outer: "bg-zinc-950",
                card: "bg-zinc-900 border-zinc-700",
                bodyLine: "bg-zinc-700",
              },
            ] as const
          ).map((item) => {
            const active = selectedTheme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedTheme(item.id)}
                className={cn(
                  "text-left rounded-2xl border p-4 transition-all",
                  active
                    ? "border-indigo-500 ring-2 ring-indigo-500/25 bg-indigo-500/5"
                    : "border-border bg-background/60 hover:border-indigo-500/40"
                )}
              >
                <div className={cn("mb-3 rounded-xl p-2.5", item.outer)}>
                  <div className={cn("overflow-hidden rounded-lg border", item.card)}>
                    <div className="h-1 bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500" />
                    <div className="bg-zinc-950 px-2.5 py-2 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="h-3.5 w-3.5 rounded bg-gradient-to-br from-indigo-500 to-cyan-500" />
                        <span className="h-2 w-12 rounded-full bg-white/80" />
                      </div>
                      <span className="h-2.5 w-8 rounded-full bg-cyan-400/40" />
                    </div>
                    <div className="p-2.5 space-y-1.5">
                      <div className={cn("h-1.5 w-3/4 rounded-full", item.bodyLine)} />
                      <div className={cn("h-1.5 w-1/2 rounded-full opacity-70", item.bodyLine)} />
                      <div className="h-4 w-full rounded bg-zinc-900/90 mt-2" />
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-foreground">{item.title}</span>
                  <div className="flex items-center gap-1.5">
                    <Badge variant={active ? "cyan" : "outline"} className="text-[10px]">
                      {item.badge}
                    </Badge>
                    {active && <CheckCircle2 className="h-4 w-4 text-indigo-500" />}
                  </div>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Template & Viewport Toolbar */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-t border-border pt-5">
          <div className="flex flex-wrap gap-1.5">
            {TEMPLATES.map((tpl) => (
              <Button
                key={tpl.id}
                type="button"
                size="sm"
                variant={activeTemplate === tpl.id ? "default" : "outline"}
                onClick={() => setActiveTemplate(tpl.id)}
                className="text-xs"
              >
                {tpl.label}
              </Button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              type="button"
              size="sm"
              variant={viewport === "desktop" ? "secondary" : "ghost"}
              onClick={() => setViewport("desktop")}
              aria-label="Preview desktop"
            >
              <Monitor className="h-3.5 w-3.5" />
              Desktop
            </Button>
            <Button
              type="button"
              size="sm"
              variant={viewport === "mobile" ? "secondary" : "ghost"}
              onClick={() => setViewport("mobile")}
              aria-label="Preview mobile"
            >
              <Smartphone className="h-3.5 w-3.5" />
              Mobile
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => loadPreview(activeTemplate, selectedTheme)}
              aria-label="Muat ulang preview"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            </Button>
          </div>
        </div>

        {/* Subject Preview Bar */}
        <div className="rounded-xl border border-border bg-secondary/40 px-4 py-2.5 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-mono uppercase text-[10px] text-muted-foreground">Subject:</span>
          <span className="font-semibold text-foreground">{previewSubject || "Memuat..."}</span>
        </div>

        {/* Sandboxed Iframe Preview */}
        <div className="rounded-2xl border border-border bg-zinc-900/20 dark:bg-zinc-950/60 p-3 sm:p-5 flex justify-center overflow-x-auto">
          <div
            className={cn(
              "transition-all duration-300 rounded-xl overflow-hidden border border-border shadow-lg bg-white",
              viewport === "mobile" ? "w-[390px] max-w-full" : "w-full max-w-[700px]"
            )}
          >
            {loading ? (
              <div className="h-[520px] flex items-center justify-center gap-2 text-sm text-muted-foreground bg-card">
                <Loader2 className="h-4 w-4 animate-spin" /> Memuat desain email...
              </div>
            ) : (
              <iframe
                title={`Preview email ${activeTemplate}`}
                srcDoc={previewHtml}
                sandbox=""
                className="w-full h-[680px] border-0 block"
              />
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
