import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";

const IS_SECURE_COOKIE =
  process.env.NODE_ENV === "production" &&
  (process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://") ?? true);

export const SESSION_COOKIE_NAME = IS_SECURE_COOKIE
  ? "__Host-educatech_session"
  : "educatech_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24; // 24 hours

export interface AdminSessionPayload {
  userId: string;
  email: string;
  name: string;
  role: string;
}

function getSecretKey(): Uint8Array {
  const raw = process.env.AUTH_SECRET;
  if (raw && raw.length >= 16) {
    return new TextEncoder().encode(raw);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET environment variable must be set (min 16 characters) in production.");
  }
  // Ephemeral fallback solely for local dev convenience when .env is missing
  return new TextEncoder().encode("dev-only-insecure-fallback-please-set-auth-secret");
}

export async function signAdminToken(payload: AdminSessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setJti(globalThis.crypto.randomUUID())
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifyAdminToken(token: string | undefined | null): Promise<AdminSessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.userId === "string" &&
      typeof payload.email === "string" &&
      typeof payload.name === "string" &&
      typeof payload.role === "string"
    ) {
      return {
        userId: payload.userId,
        email: payload.email,
        name: payload.name,
        role: payload.role,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<AdminSessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifyAdminToken(token);
}

export async function getAdminSessionFromRequest(req: NextRequest): Promise<AdminSessionPayload | null> {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return verifyAdminToken(token);
}

export async function setAdminSessionCookie(payload: AdminSessionPayload): Promise<void> {
  const token = await signAdminToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: IS_SECURE_COOKIE,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearAdminSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: IS_SECURE_COOKIE,
    path: "/",
    maxAge: 0,
  });
}
