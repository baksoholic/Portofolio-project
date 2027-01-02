import crypto from "crypto";

function deriveKey(): Buffer {
  const raw = process.env.AUTH_SECRET;
  if (raw && raw.length >= 16) {
    return crypto.createHash("sha256").update(`educatech-secret:${raw}`).digest();
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET environment variable must be set (min 16 characters) in production.");
  }
  return crypto
    .createHash("sha256")
    .update("educatech-dev-only-secret-key-please-set-auth-secret")
    .digest();
}

/**
 * Encrypt sensitive configuration values (e.g., Gmail App Password, demo passwords)
 * with AES-256-GCM before storing in the database.
 */
export function encryptSecret(plain: string): string {
  const value = plain.trim();
  if (!value) return "";
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", deriveKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

/**
 * Decrypt AES-256-GCM ciphertext stored in the database.
 * Returns empty string if input is empty or decryption fails (e.g., rotated AUTH_SECRET).
 */
export function decryptSecret(payload: string | null | undefined): string {
  if (!payload || !payload.startsWith("v1:")) return "";
  try {
    const parts = payload.split(":");
    if (parts.length !== 4) return "";
    const iv = Buffer.from(parts[1], "base64");
    const tag = Buffer.from(parts[2], "base64");
    const ciphertext = Buffer.from(parts[3], "base64");
    const decipher = crypto.createDecipheriv("aes-256-gcm", deriveKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString("utf8");
  } catch {
    return "";
  }
}

export function normalizeGmailAppPassword(host: string, rawPass: string): string {
  const trimmed = rawPass.trim();
  if (host.toLowerCase().includes("gmail") || host.toLowerCase().includes("google")) {
    return trimmed.replace(/\s+/g, "");
  }
  return trimmed;
}
