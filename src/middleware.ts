import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifyAdminToken } from "@/lib/auth";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const CSRF_EXEMPT_PREFIXES = ["/api/payments/webhook"];

function generateCspNonce(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function buildCsp(nonce: string): string {
  const isDev = process.env.NODE_ENV !== "production";
  const scriptSrc = isDev
    ? `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'unsafe-eval' 'report-sample'`
    : `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'report-sample'`;

  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https:",
    "frame-src 'self' data:",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'self'",
    "form-action 'self'",
  ].join("; ");
}

function isSameOriginHeader(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const parsedOrigin = new URL(origin);
    if (parsedOrigin.origin === request.nextUrl.origin) return true;

    const envUrl = process.env.NEXT_PUBLIC_APP_URL;
    if (envUrl) {
      const parsedEnv = new URL(envUrl);
      if (parsedOrigin.origin === parsedEnv.origin) return true;
    }

    const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
    if (host && parsedOrigin.host === host) return true;
    return false;
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");

  // Fetch Metadata + Origin CSRF protection on mutating API routes (exclude server-to-server webhooks)
  if (
    isApi &&
    MUTATING_METHODS.has(request.method) &&
    !CSRF_EXEMPT_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  ) {
    const secFetchSite = request.headers.get("sec-fetch-site");
    if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
      return new NextResponse(
        JSON.stringify({ error: "Permintaan lintas situs ditolak." }),
        {
          status: 403,
          headers: {
            "Content-Type": "application/json",
            Vary: "Sec-Fetch-Dest, Sec-Fetch-Mode, Sec-Fetch-Site",
          },
        }
      );
    }
    if (!isSameOriginHeader(request)) {
      return new NextResponse(
        JSON.stringify({ error: "Origin permintaan tidak diizinkan." }),
        {
          status: 403,
          headers: {
            "Content-Type": "application/json",
            Vary: "Sec-Fetch-Dest, Sec-Fetch-Mode, Sec-Fetch-Site",
          },
        }
      );
    }
  }

  const isAdminPage = pathname.startsWith("/admin") && pathname !== "/admin/login";
  const isAdminApi = pathname.startsWith("/api/admin");

  if (isAdminPage || isAdminApi) {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const session = await verifyAdminToken(token);

    if (!session) {
      if (isAdminApi) {
        return NextResponse.json(
          { error: "Akses ditolak. Silakan login sebagai admin." },
          { status: 401 }
        );
      }
      const loginUrl = new URL("/admin/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  if (isApi) {
    const res = NextResponse.next();
    res.headers.set("Vary", "Sec-Fetch-Dest, Sec-Fetch-Mode, Sec-Fetch-Site");
    return res;
  }

  const nonce = generateCspNonce();
  const csp = buildCsp(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("Vary", "Sec-Fetch-Dest, Sec-Fetch-Mode, Sec-Fetch-Site");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|screenshots/|favicon.ico).*)"],
};
