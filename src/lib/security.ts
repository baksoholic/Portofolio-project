import crypto from "crypto";
import dns from "dns/promises";
import net from "net";
import type { NextRequest } from "next/server";

// ---------------------------------------------------------------------------
// Sliding-window in-memory rate limiter (bounded memory with opportunistic pruning)
// ---------------------------------------------------------------------------
const buckets = new Map<string, number[]>();

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  namespace: string,
  key: string,
  maxHits: number,
  windowMs: number
): RateLimitResult {
  const fullKey = `${namespace}:${key}`;
  const now = Date.now();
  const prev = (buckets.get(fullKey) || []).filter((ts) => now - ts < windowMs);

  if (prev.length >= maxHits) {
    buckets.set(fullKey, prev);
    const oldest = prev[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  prev.push(now);
  buckets.set(fullKey, prev);

  if (buckets.size > 5000) {
    for (const [k, arr] of buckets.entries()) {
      const alive = arr.filter((ts) => now - ts < windowMs);
      if (alive.length === 0) buckets.delete(k);
      else buckets.set(k, alive);
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function clearRateLimit(namespace: string, key: string): void {
  buckets.delete(`${namespace}:${key}`);
}

export function getClientIp(req: NextRequest): string {
  const cf = req.headers.get("cf-connecting-ip");
  if (cf) return cf.trim().slice(0, 64);
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim().slice(0, 64);
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim().slice(0, 64);
  return "unknown";
}

// ---------------------------------------------------------------------------
// Canonical origin & redirect URL validation (prevents Origin Header Injection)
// ---------------------------------------------------------------------------
export function getCanonicalAppOrigin(domainFallback = "educatech.my.id"): string {
  const envUrl = (process.env.NEXT_PUBLIC_APP_URL || "").trim();
  if (envUrl) {
    try {
      const parsed = new URL(envUrl);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin;
      }
    } catch {
      // ignore invalid env URL and fall back to domain
    }
  }
  const cleanDomain = domainFallback.replace(/^https?:\/\//i, "").replace(/\/.*$/, "").trim();
  return `https://${cleanDomain || "educatech.my.id"}`;
}

const ALLOWED_MIDTRANS_HOSTS = new Set([
  "app.midtrans.com",
  "app.sandbox.midtrans.com",
]);

export function isAllowedMidtransRedirectUrl(rawUrl: string | undefined | null): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" && ALLOWED_MIDTRANS_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Signed order access tokens (HMAC-SHA256, mitigates invoice IDOR / PII exposure)
// ---------------------------------------------------------------------------
function getOrderTokenKey(): Buffer {
  const raw = process.env.AUTH_SECRET;
  if (raw && raw.length >= 16) {
    return crypto.createHash("sha256").update(`educatech-order-token:${raw}`).digest();
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET environment variable must be set (min 16 characters) in production.");
  }
  return crypto
    .createHash("sha256")
    .update("educatech-dev-only-order-token-secret")
    .digest();
}

export function createOrderAccessToken(invoiceNumber: string): string {
  return crypto
    .createHmac("sha256", getOrderTokenKey())
    .update(invoiceNumber.trim())
    .digest("base64url")
    .slice(0, 32);
}

export function verifyOrderAccessToken(
  invoiceNumber: string,
  candidate: string | null | undefined
): boolean {
  if (!candidate || candidate.length < 16 || candidate.length > 64) return false;
  const expected = createOrderAccessToken(invoiceNumber);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(candidate, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function buildOrderPath(invoiceNumber: string, accessToken?: string): string {
  const base = `/order/${encodeURIComponent(invoiceNumber)}`;
  return accessToken ? `${base}?token=${encodeURIComponent(accessToken)}` : base;
}

// ---------------------------------------------------------------------------
// PII Masking helpers (for unauthenticated public invoice views)
// ---------------------------------------------------------------------------
export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  if (digits.length <= 4) return "****";
  return `${digits.slice(0, 4)}****${digits.slice(-2)}`;
}

export function maskName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "***";
  return parts
    .map((p) => (p.length <= 2 ? `${p[0]}*` : `${p.slice(0, 2)}${"*".repeat(Math.min(4, p.length - 2))}`))
    .join(" ");
}

// ---------------------------------------------------------------------------
// CSV formula injection neutralization
// ---------------------------------------------------------------------------
export function neutralizeCsvCell(value: string): string {
  const str = String(value ?? "");
  const trimmedStart = str.replace(/^[ ]+/, "");
  const needsPrefix = /^[=+\-@\t\r]/.test(str) || /^[=+\-@\t\r]/.test(trimmedStart);
  const neutralized = needsPrefix ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

// ---------------------------------------------------------------------------
// SSRF guard for admin SMTP test endpoint
// ---------------------------------------------------------------------------
function isPrivateOrSpecialIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true; // unspecified, private, loopback
    if (a === 169 && b === 254) return true; // link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // private
    if (a === 192 && b === 168) return true; // private
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // multicast / reserved
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === "::1" || lower === "::") return true;
    if (lower.startsWith("fc") || lower.startsWith("fd")) return true; // ULA
    if (lower.startsWith("fe8") || lower.startsWith("fe9") || lower.startsWith("fea") || lower.startsWith("feb")) {
      return true; // link-local
    }
    if (lower.startsWith("::ffff:")) {
      return isPrivateOrSpecialIp(lower.slice(7));
    }
    return false;
  }
  return true;
}

export async function isSafeExternalSmtpHost(rawHost: string): Promise<{ safe: boolean; reason?: string }> {
  const host = rawHost.trim().toLowerCase();
  if (!host || host.includes("/") || host.includes("\\") || host.includes(" ")) {
    return { safe: false, reason: "Format host SMTP tidak valid." };
  }
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    return { safe: false, reason: "Host loopback/internal tidak diizinkan." };
  }
  if (net.isIP(host)) {
    if (isPrivateOrSpecialIp(host)) {
      return { safe: false, reason: "Alamat IP lokal/private tidak diizinkan untuk SMTP." };
    }
    return { safe: true };
  }
  try {
    const records = await dns.lookup(host, { all: true });
    if (records.length === 0) {
      return { safe: false, reason: "Host SMTP tidak dapat di-resolve." };
    }
    for (const rec of records) {
      if (isPrivateOrSpecialIp(rec.address)) {
        return { safe: false, reason: "Host SMTP mengarah ke alamat IP internal/private." };
      }
    }
    return { safe: true };
  } catch {
    return { safe: false, reason: "Host SMTP tidak ditemukan (DNS gagal)." };
  }
}
