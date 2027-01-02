import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { decryptSecret, normalizeGmailAppPassword } from "@/lib/crypto";
import { db } from "@/lib/db";
import { sendSmtpTestEmail } from "@/lib/email";
import { isSafeExternalSmtpHost } from "@/lib/security";
import { smtpTestSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = smtpTestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Input tes SMTP tidak valid.", issues: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const saved = await db.siteSetting.findUnique({ where: { id: "default" } });

    const host = (d.host ?? saved?.smtpHost ?? "smtp.gmail.com").trim();
    const port = d.port ?? saved?.smtpPort ?? 587;
    const secure = d.secure ?? (port === 465 ? true : saved?.smtpSecure ?? false);
    const user = (d.user ?? saved?.smtpUser ?? "").trim();
    const rawPass = d.pass && d.pass.trim().length > 0 ? d.pass : decryptSecret(saved?.smtpPassEnc);
    const pass = normalizeGmailAppPassword(host, rawPass);
    const fromName = (d.fromName ?? saved?.smtpFromName ?? saved?.brandName ?? "Educatech").trim();
    const fromEmail = (d.fromEmail || saved?.smtpFromEmail || user).trim();

    if (!host || !user || !pass) {
      return NextResponse.json(
        {
          ok: false,
          error: "Host, email akun SMTP/Gmail, dan App Password wajib diisi sebelum mengirim email tes.",
        },
        { status: 400 }
      );
    }

    const hostCheck = await isSafeExternalSmtpHost(host);
    if (!hostCheck.safe) {
      return NextResponse.json(
        { ok: false, error: hostCheck.reason || "Host SMTP tidak diizinkan." },
        { status: 400 }
      );
    }

    const result = await sendSmtpTestEmail({
      toEmail: d.toEmail,
      config: { host, port, secure, user, pass, fromName, fromEmail },
      brandName: saved?.brandName || "Educatech",
      domain: saved?.domain || "educatech.my.id",
    });

    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, message: result.message });
  } catch (err) {
    console.error("POST /api/admin/settings/test-smtp error:", err);
    return NextResponse.json({ ok: false, error: "Gagal menjalankan tes SMTP." }, { status: 500 });
  }
}
