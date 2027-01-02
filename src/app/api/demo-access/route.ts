import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { resolveAbsoluteDemoUrl, resolveDemoCredentials } from "@/lib/demo-credentials";
import { sendDemoAccessEmail } from "@/lib/email";
import { demoAccessSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

// Simple in-memory sliding window rate limit to protect Gmail SMTP quota
const ipHits = new Map<string, number[]>();
const emailProductHits = new Map<string, number[]>();
const WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PER_IP = 6;
const MAX_PER_EMAIL_PRODUCT = 3;

function pruneAndCheck(store: Map<string, number[]>, key: string, maxHits: number): boolean {
  const now = Date.now();
  const prev = (store.get(key) || []).filter((ts) => now - ts < WINDOW_MS);
  if (prev.length >= maxHits) {
    store.set(key, prev);
    return false;
  }
  prev.push(now);
  store.set(key, prev);

  // Opportunistic cleanup so map never grows unbounded
  if (store.size > 5000) {
    for (const [k, arr] of store.entries()) {
      const alive = arr.filter((ts) => now - ts < WINDOW_MS);
      if (alive.length === 0) store.delete(k);
      else store.set(k, alive);
    }
  }
  return true;
}

function getClientIp(req: NextRequest): string {
  const cf = req.headers.get("cf-connecting-ip");
  if (cf) return cf.trim();
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "unknown";
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = demoAccessSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Mohon lengkapi data yang diminta dengan benar.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const d = parsed.data;

    // Honeypot check: silently pretend success to bots
    if (d.website && d.website.trim().length > 0) {
      return NextResponse.json({
        ok: true,
        status: "SENT",
        productName: "Demo",
        demoUrl: "/",
        requiresLogin: true,
        message: "Permintaan diterima. Silakan cek email Anda.",
      });
    }

    const ip = getClientIp(req);
    const emailKey = `${d.email.toLowerCase()}::${d.productSlug.toLowerCase()}`;

    if (!pruneAndCheck(ipHits, ip, MAX_PER_IP)) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan dari jaringan Anda. Silakan coba lagi dalam 10 menit." },
        { status: 429 }
      );
    }
    if (!pruneAndCheck(emailProductHits, emailKey, MAX_PER_EMAIL_PRODUCT)) {
      return NextResponse.json(
        { error: "Password demo untuk email ini sudah dikirim. Silakan cek inbox/spam Anda atau tunggu beberapa menit." },
        { status: 429 }
      );
    }

    const [product, settings] = await Promise.all([
      db.product.findUnique({ where: { slug: d.productSlug } }),
      db.siteSetting.findUnique({ where: { id: "default" } }),
    ]);

    if (!product || product.status !== "PUBLISHED" || !product.demoEnabled) {
      return NextResponse.json(
        { error: "Demo untuk produk ini sedang tidak tersedia." },
        { status: 404 }
      );
    }

    const domain = settings?.domain || "educatech.my.id";
    const brandName = settings?.brandName || "Educatech";
    const contactEmail = settings?.contactEmail || `halo@${domain}`;
    const absoluteDemoUrl = resolveAbsoluteDemoUrl(product.demoUrl, domain);
    const creds = resolveDemoCredentials(product);

    const { result } = await sendDemoAccessEmail({
      recipientName: d.fullName,
      recipientEmail: d.email,
      organization: d.organization,
      productName: product.name,
      productSlug: product.slug,
      demoUrl: absoluteDemoUrl,
      requiresLogin: creds.requiresLogin,
      demoEmail: creds.email,
      demoPassword: creds.password,
      demoNotes: creds.notes,
      brandName,
      domain,
      contactEmail,
    });

    await db.demoLead.create({
      data: {
        productId: product.id,
        productSlug: product.slug,
        productName: product.name,
        fullName: d.fullName,
        email: d.email.toLowerCase(),
        phone: d.phone,
        organization: d.organization,
        emailStatus: result.status,
        emailProvider: result.provider,
        emailError: result.errorMessage,
        ipAddress: ip !== "unknown" ? ip.slice(0, 64) : null,
        userAgent: (req.headers.get("user-agent") || "").slice(0, 300) || null,
      },
    });

    // IMPORTANT: Never expose demo password in the HTTP response body!
    if (result.status === "FAILED") {
      return NextResponse.json(
        {
          ok: false,
          status: "FAILED",
          productName: product.name,
          demoUrl: absoluteDemoUrl,
          requiresLogin: creds.requiresLogin,
          error:
            "Data Anda sudah tercatat, namun pengiriman email password sedang mengalami kendala. Silakan coba beberapa saat lagi atau hubungi kami via WhatsApp.",
        },
        { status: 502 }
      );
    }

    if (result.status === "PREVIEW") {
      return NextResponse.json({
        ok: true,
        status: "PREVIEW",
        productName: product.name,
        demoUrl: absoluteDemoUrl,
        requiresLogin: creds.requiresLogin,
        message:
          "Permintaan Anda sudah tercatat. Pengiriman email otomatis sedang dalam mode preview (SMTP belum diaktifkan oleh admin).",
      });
    }

    return NextResponse.json({
      ok: true,
      status: "SENT",
      productName: product.name,
      demoUrl: absoluteDemoUrl,
      requiresLogin: creds.requiresLogin,
      message: `Tautan & kredensial akses demo telah dikirim ke ${d.email}. Silakan periksa inbox atau folder spam Anda.`,
    });
  } catch (err) {
    console.error("POST /api/demo-access error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses permintaan demo." },
      { status: 500 }
    );
  }
}
