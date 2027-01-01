export function parseDateSafe(raw) {
  if (!raw) return null;
  const s = String(raw).trim().slice(0, 10);
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  m = /^(\d{2})[-/](\d{2})[-/](\d{4})$/.exec(s);
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  const d = new Date(raw);
  return isNaN(d) ? null : d;
}

// Compute masa kerja (working period) from tanggal_masuk ISO date string
export function masaKerja(tglMasuk) {
  const d = parseDateSafe(tglMasuk);
  if (!d) return "-";
  const now = new Date();
  let years = now.getFullYear() - d.getFullYear();
  let months = now.getMonth() - d.getMonth();
  let days = now.getDate() - d.getDate();
  if (days < 0) { months -= 1; days += 30; }
  if (months < 0) { years -= 1; months += 12; }
  if (years < 0) return "-";
  const parts = [];
  if (years > 0) parts.push(`${years} thn`);
  if (months > 0) parts.push(`${months} bln`);
  if (parts.length === 0) parts.push(`${days} hari`);
  return parts.join(" ");
}

export function masaKerjaYears(tglMasuk) {
  const d = parseDateSafe(tglMasuk);
  if (!d) return 0;
  return Math.max(0, (Date.now() - d.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
}

export function usiaTahunBulan(tglLahir) {
  const d = parseDateSafe(tglLahir);
  if (!d) return null;
  const now = new Date();
  let years = now.getFullYear() - d.getFullYear();
  let months = now.getMonth() - d.getMonth();
  if (now.getDate() < d.getDate()) months -= 1;
  if (months < 0) { years -= 1; months += 12; }
  if (years < 0) return null;
  return {
    years,
    months,
    yearsFloat: Math.max(0, (now.getTime() - d.getTime()) / (365.2425 * 24 * 60 * 60 * 1000)),
    label: months > 0 ? `${years} thn ${months} bln` : `${years} thn`,
  };
}

export const WIB_TIMEZONE = "Asia/Jakarta";

const wibDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: WIB_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Mengembalikan string tanggal YYYY-MM-DD sesuai zona waktu WIB (Asia/Jakarta),
 * menghindari selisih 1 hari akibat konversi UTC dari toISOString().slice(0, 10).
 */
export function formatDateWIB(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  return wibDateFormatter.format(d);
}

/**
 * Tanggal hari ini dalam format YYYY-MM-DD (WIB).
 */
export function todayWIB() {
  return formatDateWIB(new Date());
}

/**
 * Tanggal relatif terhadap hari ini dalam format YYYY-MM-DD (WIB).
 * Contoh: offsetDateWIB(3) -> 3 hari ke depan menurut kalender WIB.
 */
export function offsetDateWIB(daysOffset = 0) {
  const base = todayWIB();
  const [y, m, d] = base.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + daysOffset));
  return utc.toISOString().slice(0, 10);
}

/**
 * Mengembalikan { year, month } (month 1-12) saat ini menurut zona waktu WIB.
 */
export function currentMonthYearWIB() {
  const [y, m] = todayWIB().split("-").map(Number);
  return { year: y, month: m };
}

/**
 * Format YYYY-MM-DD ke DD/MM/YYYY untuk tampilan lokal Indonesia.
 */
export function formatDateIndo(iso) {
  if (!iso) return "";
  const [y, m, d] = String(iso).slice(0, 10).split("-");
  return d && m && y ? `${d}/${m}/${y}` : String(iso);
}
