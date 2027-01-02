"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  ArrowLeft,
  Loader2,
  Lock,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { useCart } from "@/components/providers/cart-provider";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { formatRupiah, PACKAGE_TYPE_LABELS } from "@/lib/utils";

const formSchema = z.object({
  customerName: z.string().trim().min(2, "Nama lengkap wajib diisi (min. 2 karakter)"),
  customerEmail: z.string().trim().email("Masukkan alamat email yang valid"),
  customerPhone: z
    .string()
    .trim()
    .min(8, "Nomor WhatsApp minimal 8 digit")
    .regex(/^[0-9+\-\s()]+$/, "Hanya angka, spasi, dan simbol +, -"),
  organization: z.string().trim().max(160).optional(),
  notes: z.string().trim().max(1500).optional(),
});

type FormValues = z.infer<typeof formSchema>;

interface CheckoutClientProps {
  paymentMode: "mock" | "production";
  domain: string;
}

export function CheckoutClient({ paymentMode, domain }: CheckoutClientProps) {
  const router = useRouter();
  const { items, removeItem, clearCart, subtotalIdr, hasCustomQuote } = useCart();
  const [submitting, setSubmitting] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    mode: "onBlur",
    defaultValues: {
      customerName: "",
      customerEmail: "",
      customerPhone: "",
      organization: "",
      notes: "",
    },
  });

  const onSubmit = async (values: FormValues) => {
    if (items.length === 0) {
      toast.error("Keranjang kosong. Pilih minimal satu paket terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/payments/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          items: items.map((i) => ({
            packageId: i.packageId,
            quantity: i.quantity,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal memproses pesanan.");
      }

      clearCart();
      toast.success(`Invoice ${data.invoiceNumber} berhasil dibuat!`);

      if (data.paymentProvider === "midtrans" && typeof data.paymentUrl === "string") {
        let isSafeMidtrans = false;
        try {
          const parsedUrl = new URL(data.paymentUrl);
          isSafeMidtrans =
            parsedUrl.protocol === "https:" &&
            (parsedUrl.hostname === "app.midtrans.com" ||
              parsedUrl.hostname === "app.sandbox.midtrans.com");
        } catch {
          isSafeMidtrans = false;
        }
        if (!isSafeMidtrans) {
          throw new Error("Tautan gateway pembayaran tidak valid.");
        }
        window.location.href = data.paymentUrl;
        return;
      }

      router.push(data.orderUrl || `/order/${encodeURIComponent(data.invoiceNumber)}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Terjadi kesalahan checkout.");
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-border bg-card p-10 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-secondary/50 text-muted-foreground">
          <ShoppingBag className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-bold text-foreground">Keranjang Anda Kosong</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Silakan pilih produk, paket instalasi, atau layanan kustomisasi terlebih dahulu.
        </p>
        <Button className="mt-6" asChild>
          <Link href="/#katalog">Kembali ke Katalog</Link>
        </Button>
      </div>
    );
  }

  return (
    <div>
      <Link
        href="/#katalog"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Tambah Layanan Lain
      </Link>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
            Checkout & Pembuatan Invoice
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Total pembayaran divalidasi ulang di server dari database {domain}.
          </p>
        </div>
        <Badge variant={paymentMode === "mock" ? "warning" : "cyan"}>
          {paymentMode === "mock" ? "Mode Pembayaran: Sandbox (Mock)" : "Mode Produksi: Midtrans Snap"}
        </Badge>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Form */}
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="lg:col-span-7 rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-5"
        >
          <h2 className="font-display text-lg font-bold text-foreground">Data Pemesan</h2>

          <div className="space-y-1.5">
            <Label htmlFor="customerName">
              Nama Lengkap <span className="text-rose-500" aria-hidden="true">*</span>
            </Label>
            <Input
              id="customerName"
              autoComplete="name"
              enterKeyHint="next"
              placeholder="Contoh: Budi Santoso"
              aria-invalid={Boolean(errors.customerName)}
              aria-describedby={errors.customerName ? "err-name" : undefined}
              {...register("customerName")}
            />
            {errors.customerName && (
              <p id="err-name" role="alert" className="text-xs text-rose-500">
                {errors.customerName.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="customerEmail">
                Email Notifikasi Invoice <span className="text-rose-500" aria-hidden="true">*</span>
              </Label>
              <Input
                id="customerEmail"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                placeholder="nama@instansi.id"
                aria-invalid={Boolean(errors.customerEmail)}
                aria-describedby={errors.customerEmail ? "err-email" : undefined}
                {...register("customerEmail")}
              />
              {errors.customerEmail && (
                <p id="err-email" role="alert" className="text-xs text-rose-500">
                  {errors.customerEmail.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="customerPhone">
                Nomor WhatsApp <span className="text-rose-500" aria-hidden="true">*</span>
              </Label>
              <Input
                id="customerPhone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                enterKeyHint="next"
                placeholder="081234567890"
                aria-invalid={Boolean(errors.customerPhone)}
                aria-describedby={errors.customerPhone ? "err-phone" : undefined}
                {...register("customerPhone")}
              />
              {errors.customerPhone && (
                <p id="err-phone" role="alert" className="text-xs text-rose-500">
                  {errors.customerPhone.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="organization">Nama Sekolah / Institusi / Perusahaan</Label>
            <Input
              id="organization"
              autoComplete="organization"
              placeholder="Opsional"
              {...register("organization")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes">Catatan Kebutuhan / Kustomisasi</Label>
            <Textarea
              id="notes"
              placeholder="Ceritakan target domain, jumlah pengguna, atau fitur khusus yang diinginkan..."
              {...register("notes")}
            />
          </div>

          <div className="rounded-xl border border-border bg-background/60 p-4 flex items-start gap-3 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-500 mt-0.5" aria-hidden="true" />
            <span>
              Invoice otomatis dikirim ke email Anda melalui sistem notifikasi{" "}
              <strong className="text-foreground">no-reply@{domain}</strong>. Total biaya akan dihitung ulang di sisi server.
            </span>
          </div>

          <Button type="submit" size="xl" className="w-full" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Membuat Invoice...
              </>
            ) : (
              <>
                <Lock className="h-4 w-4" aria-hidden="true" />
                {subtotalIdr > 0
                  ? `Buat Invoice (${formatRupiah(subtotalIdr)})`
                  : "Kirim Permintaan Penawaran"}
              </>
            )}
          </Button>
        </form>

        {/* Order Summary */}
        <aside className="lg:col-span-5">
          <div className="rounded-2xl border border-border bg-card p-6 sticky top-24">
            <h2 className="font-display text-lg font-bold text-foreground">Ringkasan Pesanan</h2>
            <ul className="mt-4 divide-y divide-border">
              {items.map((item) => {
                const isQuote = !item.isPriceVisible || item.priceIdr <= 0;
                return (
                  <li key={item.packageId} className="py-3.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Badge variant="outline" className="text-[10px] mb-1">
                        {PACKAGE_TYPE_LABELS[item.packageType] || item.packageType}
                      </Badge>
                      <p className="text-sm font-semibold text-foreground">{item.packageName}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.productName} &times; {item.quantity}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <span className="font-mono text-xs font-semibold text-foreground">
                        {isQuote ? "Penawaran" : formatRupiah(item.priceIdr * item.quantity)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeItem(item.packageId)}
                        aria-label={`Hapus ${item.packageName}`}
                        className="text-muted-foreground hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="mt-4 border-t border-border pt-4 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Estimasi Total</span>
                <span className="font-mono text-lg font-bold text-foreground">
                  {subtotalIdr > 0 ? formatRupiah(subtotalIdr) : "Menunggu Penawaran"}
                </span>
              </div>
              {hasCustomQuote && (
                <p className="text-xs text-cyan-700 dark:text-cyan-300">
                  Item bertanda &ldquo;Penawaran&rdquo; akan dikonfirmasi estimasi biayanya setelah invoice tercatat.
                </p>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
