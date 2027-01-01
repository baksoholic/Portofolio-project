const M = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
export const MONTHS_FULL = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

export const rp = (n) => (n < 0 ? "-Rp " : "Rp ") + Math.abs(Math.round(n || 0)).toLocaleString("id-ID");
export const num = (n) => Number(n || 0).toLocaleString("id-ID", { maximumFractionDigits: 2 });
export const tgl = (s) => {
  if (!s) return "-";
  const [y, m, d] = s.slice(0, 10).split("-");
  return `${d} ${M[+m - 1]} ${y}`;
};
export const bulan = (ym) => {
  const [y, m] = ym.split("-");
  return `${MONTHS_FULL[+m - 1]} ${y}`;
};

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const today = () => iso(new Date());
export const monthRange = (offset = 0) => {
  const n = new Date();
  const s = new Date(n.getFullYear(), n.getMonth() + offset, 1);
  const e = new Date(n.getFullYear(), n.getMonth() + offset + 1, 0);
  return [iso(s), iso(e)];
};
export const yearRange = () => {
  const y = new Date().getFullYear();
  return [`${y}-01-01`, `${y}-12-31`];
};

export function downloadCSV(name, headers, rows) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = "\ufeff" + [headers, ...rows].map((r) => r.map(esc).join(";")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

const SAT = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
function tb(n) {
  if (n < 12) return SAT[n];
  if (n < 20) return tb(n - 10) + " belas";
  if (n < 100) return tb(Math.floor(n / 10)) + " puluh " + tb(n % 10);
  if (n < 200) return "seratus " + tb(n - 100);
  if (n < 1000) return tb(Math.floor(n / 100)) + " ratus " + tb(n % 100);
  if (n < 2000) return "seribu " + tb(n - 1000);
  if (n < 1e6) return tb(Math.floor(n / 1000)) + " ribu " + tb(n % 1000);
  if (n < 1e9) return tb(Math.floor(n / 1e6)) + " juta " + tb(n % 1e6);
  if (n < 1e12) return tb(Math.floor(n / 1e9)) + " miliar " + tb(n % 1e9);
  return tb(Math.floor(n / 1e12)) + " triliun " + tb(n % 1e12);
}
export const terbilang = (n) => {
  const s = tb(Math.round(n || 0)).replace(/\s+/g, " ").trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) + " rupiah" : "Nol rupiah";
};

export const waLink = (wa, text = "") => {
  const d = String(wa || "").replace(/\D/g, "");
  return d.length >= 9 ? `https://wa.me/${d}?text=${encodeURIComponent(text)}` : null;
};
