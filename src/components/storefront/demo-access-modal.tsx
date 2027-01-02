"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Building2,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Mail,
  Phone,
  ShieldCheck,
  User,
  Send,
  AlertCircle,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const formSchema = z.object({
  fullName: z.string().trim().min(2, "Nama lengkap minimal 2 karakter").max(120),
  email: z.string().trim().email("Masukkan alamat email yang valid").max(160),
  phone: z
    .string()
    .trim()
    .min(8, "Nomor kontak/WhatsApp minimal 8 digit")
    .max(25)
    .regex(/^[0-9+\-\s()]+$/, "Hanya boleh berisi angka, +, -, atau spasi"),
  organization: z.string().trim().min(2, "Nama lembaga/instansi minimal 2 karakter").max(160),
  website: z.string().max(200).optional(),
});

type FormValues = z.infer<typeof formSchema>;

export interface DemoTarget {
  slug: string;
  name: string;
  demoUrl: string;
}

interface DemoResultState {
  status: "SENT" | "PREVIEW";
  message: string;
  demoUrl: string;
  email: string;
  requiresLogin: boolean;
}

interface DemoAccessModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: DemoTarget | null;
}

export function DemoAccessModal({ open, onOpenChange, target }: DemoAccessModalProps) {
  const router = useRouter();
  const [result, setResult] = React.useState<DemoResultState | null>(null);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      organization: "",
      website: "",
    },
  });

  React.useEffect(() => {
    if (!open) {
      setResult(null);
      setServerError(null);
      reset();
    }
  }, [open, reset]);

  const onSubmit = async (values: FormValues) => {
    if (!target) return;
    setServerError(null);
    try {
      const res = await fetch("/api/demo-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productSlug: target.slug,
          fullName: values.fullName,
          email: values.email,
          phone: values.phone,
          organization: values.organization,
          website: values.website || "",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setServerError(
          data.error || "Gagal memproses permintaan akses demo. Silakan coba kembali."
        );
        return;
      }

      setResult({
        status: data.status === "PREVIEW" ? "PREVIEW" : "SENT",
        message:
          data.message ||
          `Tautan dan password akses demo telah dikirim ke ${values.email}.`,
        demoUrl: data.demoUrl || target.demoUrl,
        email: values.email,
        requiresLogin: Boolean(data.requiresLogin),
      });
    } catch {
      setServerError("Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.");
    }
  };

  const handleOpenDemo = () => {
    if (!target) return;
    const url = result?.demoUrl || target.demoUrl;
    onOpenChange(false);
    if (url.startsWith("/")) {
      router.push(url);
    } else {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md border-indigo-500/25">
        {result ? (
          <div className="space-y-5 py-2 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-500/30 bg-cyan-500/12 text-cyan-500">
              <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
            </div>

            <div className="space-y-2">
              <Badge variant={result.status === "SENT" ? "cyan" : "warning"}>
                {result.status === "SENT" ? "Email Terkirim" : "Mode Preview"}
              </Badge>
              <DialogTitle className="text-xl font-bold text-foreground">
                {result.status === "SENT" ? "Cek Inbox Email Anda" : "Permintaan Tercatat"}
              </DialogTitle>
              <DialogDescription className="text-sm leading-relaxed">
                {result.message}
              </DialogDescription>
            </div>

            <div className="rounded-xl border border-border bg-secondary/40 px-4 py-3 text-left text-xs text-muted-foreground space-y-1">
              <p>
                Aplikasi: <strong className="text-foreground">{target?.name}</strong>
              </p>
              <p>
                Tujuan email: <strong className="font-mono text-foreground">{result.email}</strong>
              </p>
              {result.requiresLogin && (
                <p className="pt-1 text-[11px]">
                  Jika belum masuk dalam 1–2 menit, periksa folder <strong>Spam</strong> atau{" "}
                  <strong>Promosi</strong>.
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <Button variant="outline" onClick={() => onOpenChange(false)} className="sm:flex-1">
                Tutup
              </Button>
              <Button onClick={handleOpenDemo} className="sm:flex-1">
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                Buka Halaman Demo
              </Button>
            </div>
          </div>
        ) : (
          <>
            <DialogHeader>
              <div className="mb-1 flex items-center gap-2">
                <Badge variant="cyan" className="text-[10px]">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  Akses Demo Terverifikasi
                </Badge>
              </div>
              <DialogTitle className="text-xl leading-snug">
                Coba Demo {target?.name || "Aplikasi"}
              </DialogTitle>
              <DialogDescription className="leading-relaxed">
                Lengkapi data singkat di bawah. Link akses dan password login demo akan dikirim otomatis ke email Anda melalui SMTP.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-1" noValidate>
              {/* Hidden honeypot input for simple bot filtering */}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="hidden"
                {...register("website")}
              />

              <div className="space-y-1.5">
                <Label htmlFor="demo-fullName" className="flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
                  Nama Lengkap
                </Label>
                <Input
                  id="demo-fullName"
                  placeholder="Contoh: Budi Santoso"
                  autoComplete="name"
                  disabled={isSubmitting}
                  {...register("fullName")}
                />
                {errors.fullName && (
                  <p className="text-xs text-rose-500">{errors.fullName.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="demo-email" className="flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                  Email Aktif <span className="text-[11px] text-muted-foreground">(pengiriman password)</span>
                </Label>
                <Input
                  id="demo-email"
                  type="email"
                  placeholder="nama@lembaga.com"
                  autoComplete="email"
                  disabled={isSubmitting}
                  {...register("email")}
                />
                {errors.email && (
                  <p className="text-xs text-rose-500">{errors.email.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="demo-phone" className="flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-violet-500" aria-hidden="true" />
                  Nomor Kontak / WhatsApp
                </Label>
                <Input
                  id="demo-phone"
                  type="tel"
                  placeholder="0812xxxxxxxx"
                  autoComplete="tel"
                  disabled={isSubmitting}
                  {...register("phone")}
                />
                {errors.phone && (
                  <p className="text-xs text-rose-500">{errors.phone.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="demo-organization" className="flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
                  Nama Lembaga / Instansi / Perusahaan
                </Label>
                <Input
                  id="demo-organization"
                  placeholder="Contoh: PT Nusantara Digital / Yayasan Pendidikan"
                  autoComplete="organization"
                  disabled={isSubmitting}
                  {...register("organization")}
                />
                {errors.organization && (
                  <p className="text-xs text-rose-500">{errors.organization.message}</p>
                )}
              </div>

              {serverError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{serverError}</span>
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={isSubmitting}
                  className="sm:w-auto"
                >
                  Batal
                </Button>
                <Button type="submit" disabled={isSubmitting} className="flex-1">
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Mengirim Password...
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" aria-hidden="true" />
                      Kirim Password ke Email
                    </>
                  )}
                </Button>
              </div>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
