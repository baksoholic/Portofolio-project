import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { setAdminSessionCookie } from "@/lib/auth";
import { checkRateLimit, clearRateLimit, getClientIp } from "@/lib/security";
import { loginSchema } from "@/lib/validators";

// Constant dummy bcrypt hash (cost 12) so non-existent emails take similar verification time
const DUMMY_BCRYPT_HASH =
  "$2a$12$C6UzMDM.H6dfI/f/IKxGhuXH5N9P/d7nB6G3g0uH4F8vK9d1uK4yS";

const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_PER_IP = 15;
const MAX_FAILED_PER_ACCOUNT_IP = 5;

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const ipLimit = checkRateLimit("admin-login-ip", ip, MAX_PER_IP, LOGIN_WINDOW_MS);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak percobaan login. Silakan coba lagi beberapa menit lagi." },
        { status: 429, headers: { "Retry-After": String(ipLimit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Email atau kata sandi tidak valid." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const accountKey = `${ip}::${email}`;
    const accountLimit = checkRateLimit(
      "admin-login-fail",
      accountKey,
      MAX_FAILED_PER_ACCOUNT_IP,
      LOGIN_WINDOW_MS
    );
    if (!accountLimit.allowed) {
      return NextResponse.json(
        { error: "Akun sementara dikunci karena terlalu banyak percobaan gagal. Coba lagi nanti." },
        { status: 429, headers: { "Retry-After": String(accountLimit.retryAfterSeconds) } }
      );
    }

    const admin = await db.adminUser.findUnique({ where: { email } });
    const hashToCompare = admin?.passwordHash || DUMMY_BCRYPT_HASH;
    const isMatch = await bcrypt.compare(parsed.data.password, hashToCompare);

    if (!admin || !admin.isActive || !isMatch) {
      return NextResponse.json(
        { error: "Email atau kata sandi salah." },
        { status: 401 }
      );
    }

    clearRateLimit("admin-login-fail", accountKey);

    await db.adminUser.update({
      where: { id: admin.id },
      data: { lastLoginAt: new Date() },
    });

    await setAdminSessionCookie({
      userId: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
    });

    return NextResponse.json({
      ok: true,
      user: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
        role: admin.role,
      },
    });
  } catch (err) {
    console.error("POST /api/auth/login error:", err);
    return NextResponse.json({ error: "Terjadi kesalahan saat login." }, { status: 500 });
  }
}
