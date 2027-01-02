import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateId(dateInput: Date | string | null | undefined, withTime = false): string {
  if (!dateInput) return "-";
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function generateInvoiceNumber(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const randomBytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(randomBytes);
  let rand = "";
  for (let i = 0; i < randomBytes.length; i++) {
    rand += chars[randomBytes[i] % chars.length];
  }
  return `INV-${y}${m}${d}-${rand}`;
}

export function buildWhatsappLink(phone: string, message: string): string {
  const cleaned = phone.replace(/[^\d]/g, "");
  const normalized = cleaned.startsWith("0") ? `62${cleaned.slice(1)}` : cleaned;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export const PACKAGE_TYPE_LABELS: Record<string, string> = {
  LICENSE: "Lisensi",
  INSTALLATION: "Instalasi",
  CUSTOMIZATION: "Kustomisasi",
  ADDON: "Add-on",
};

export const ORDER_STATUS_META: Record<
  string,
  { label: string; tone: "pending" | "paid" | "expired" | "failed" }
> = {
  PENDING: { label: "Menunggu Pembayaran", tone: "pending" },
  PAID: { label: "Lunas", tone: "paid" },
  EXPIRED: { label: "Kedaluwarsa", tone: "expired" },
  FAILED: { label: "Gagal", tone: "failed" },
};

export const DEMO_PROJECTS = [
  { slug: "hrms", label: "HRMS", shortDesc: "SDM, Presensi & Payroll" },
  { slug: "connect", label: "Connect Suite", shortDesc: "KPI & Dokumen" },
  { slug: "lms", label: "LMS Platform", shortDesc: "E-Learning & Sertifikat" },
  { slug: "catering", label: "Katering", shortDesc: "Order, Dapur & Kas" },
  { slug: "mini-erp", label: "Mini-ERP", shortDesc: "POS & Akuntansi" },
  { slug: "approval", label: "Approval", shortDesc: "Workflow Digital" },
  { slug: "quran-learning", label: "Qur'an Learning", shortDesc: "Halaqah & Mutaba'ah" },
] as const;
