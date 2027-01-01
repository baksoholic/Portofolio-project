/**
 * Isolated Dummy Datasets (Bahasa Indonesia) for all 7 demos.
 * Strictly NO real organization data, credentials, or production links.
 */

export function createSandboxStore<T>(key: string, initialData: T) {
  const storageKey = `educatech-sandbox-v1:${key}`;

  const read = (): T => {
    if (typeof window === "undefined") return initialData;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) return initialData;
      const parsed = JSON.parse(raw) as { savedAt: number; data: T };
      // Auto-reset after 60 minutes to keep demo fresh
      if (Date.now() - parsed.savedAt > 60 * 60 * 1000) {
        window.localStorage.removeItem(storageKey);
        return initialData;
      }
      return parsed.data;
    } catch {
      return initialData;
    }
  };

  const write = (next: T) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({ savedAt: Date.now(), data: next })
      );
    } catch {
      // ignore quota error
    }
  };

  const reset = () => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(storageKey);
    }
    return initialData;
  };

  return { read, write, reset };
}

// ---------------------------------------------------------------------------
// 1. HRMS Demo Seed
// ---------------------------------------------------------------------------
export interface HrmsEmployee {
  id: string;
  nip: string;
  nama: string;
  jabatan: string;
  unit: string;
  statusKepegawaian: "Tetap" | "Kontrak" | "Paruh Waktu";
  hadir: number;
  terlambat: number;
  gajiPokok: number;
  skorKinerja: number;
}

export interface HrmsLeave {
  id: string;
  nama: string;
  unit: string;
  jenis: "Cuti Tahunan" | "Izin Sakit" | "Dinas Luar";
  tanggal: string;
  durasi: number;
  status: "Menunggu Atasan" | "Menunggu HR" | "Disetujui" | "Ditolak";
}

export const INITIAL_HRMS = {
  employees: [
    { id: "e1", nip: "EDU-24001", nama: "Rizky Pratama", jabatan: "Koordinator Akademik", unit: "Unit A", statusKepegawaian: "Tetap" as const, hadir: 21, terlambat: 0, gajiPokok: 6800000, skorKinerja: 92 },
    { id: "e2", nip: "EDU-24002", nama: "Siti Rahmawati", jabatan: "Staff Keuangan", unit: "Pusat", statusKepegawaian: "Tetap" as const, hadir: 20, terlambat: 1, gajiPokok: 6100000, skorKinerja: 88 },
    { id: "e3", nip: "EDU-24003", nama: "Hendri Kurniawan", jabatan: "Pengajar Senior", unit: "Unit B", statusKepegawaian: "Tetap" as const, hadir: 21, terlambat: 0, gajiPokok: 5900000, skorKinerja: 90 },
    { id: "e4", nip: "EDU-24004", nama: "Nadia Permata", jabatan: "Admin Operasional", unit: "Unit A", statusKepegawaian: "Kontrak" as const, hadir: 19, terlambat: 2, gajiPokok: 4700000, skorKinerja: 84 },
    { id: "e5", nip: "EDU-24005", nama: "Fajar Hidayat", jabatan: "Instruktur Lab", unit: "Unit C", statusKepegawaian: "Paruh Waktu" as const, hadir: 16, terlambat: 0, gajiPokok: 3800000, skorKinerja: 86 },
  ] as HrmsEmployee[],
  leaves: [
    { id: "l1", nama: "Nadia Permata", unit: "Unit A", jenis: "Cuti Tahunan" as const, tanggal: "14–15 Jan 2027", durasi: 2, status: "Menunggu Atasan" as const },
    { id: "l2", nama: "Hendri Kurniawan", unit: "Unit B", jenis: "Dinas Luar" as const, tanggal: "18 Jan 2027", durasi: 1, status: "Menunggu HR" as const },
    { id: "l3", nama: "Siti Rahmawati", unit: "Pusat", jenis: "Izin Sakit" as const, tanggal: "05 Jan 2027", durasi: 1, status: "Disetujui" as const },
  ] as HrmsLeave[],
};

// ---------------------------------------------------------------------------
// 2. Connect Suite (KPI & Dokumen) Demo Seed
// ---------------------------------------------------------------------------
export interface ConnectDoc {
  id: string;
  nomor: string;
  judul: string;
  kategori: "Surat Masuk" | "Surat Keluar" | "Laporan Bulanan";
  unit: string;
  status: "Menunggu Review" | "Disetujui" | "Diterima";
  tanggal: string;
}

export interface ConnectKpi {
  id: string;
  kode: string;
  nama: string;
  perspektif: string;
  target: number;
  realisasi: number;
  bobot: number;
  satuan: string;
}

export const INITIAL_CONNECT = {
  docs: [
    { id: "d1", nomor: "012/SK/EDU/I/2027", judul: "SK Penugasan Tim Digitalisasi 2027", kategori: "Surat Keluar" as const, unit: "Sekretariat", status: "Disetujui" as const, tanggal: "03 Jan 2027" },
    { id: "d2", nomor: "LAP-FIN-2027-01", judul: "Laporan Realisasi Anggaran Kuartal IV", kategori: "Laporan Bulanan" as const, unit: "Bidang Keuangan", status: "Menunggu Review" as const, tanggal: "05 Jan 2027" },
    { id: "d3", nomor: "045/UND/EXT/2027", judul: "Undangan Forum Mutu Regional", kategori: "Surat Masuk" as const, unit: "Unit B", status: "Diterima" as const, tanggal: "06 Jan 2027" },
  ] as ConnectDoc[],
  kpis: [
    { id: "k1", kode: "KPI-DIG-01", nama: "Digitalisasi Arsip & Persuratan", perspektif: "Digital", target: 100, realisasi: 92, bobot: 25, satuan: "%" },
    { id: "k2", kode: "KPI-SDM-02", nama: "Pemenuhan Jam Pelatihan Staf", perspektif: "Human Capital", target: 40, realisasi: 34, bobot: 20, satuan: "JP" },
    { id: "k3", kode: "KPI-FIN-03", nama: "Ketepatan Laporan Keuangan Bulanan", perspektif: "Financial", target: 100, realisasi: 100, bobot: 30, satuan: "%" },
    { id: "k4", kode: "KPI-OPS-04", nama: "Penyelesaian Program Kerja Tepat Waktu", perspektif: "Quality", target: 90, realisasi: 72, bobot: 25, satuan: "%" },
  ] as ConnectKpi[],
};

// ---------------------------------------------------------------------------
// 3. Modern LMS Demo Seed
// ---------------------------------------------------------------------------
export interface LmsCourse {
  id: string;
  judul: string;
  instruktur: string;
  jp: number;
  modulSelesai: number;
  totalModul: number;
  kategori: string;
}

export interface LmsSubmission {
  id: string;
  peserta: string;
  kursus: string;
  tugas: string;
  status: "Menunggu Nilai" | "Lulus";
  skor: number | null;
}

export const INITIAL_LMS = {
  courses: [
    { id: "c1", judul: "Desain Pembelajaran Digital Interaktif", instruktur: "Dr. Aditya Mahendra", jp: 12, modulSelesai: 4, totalModul: 5, kategori: "Pedagogi" },
    { id: "c2", judul: "Manajemen Kelas & Evaluasi Formatif", instruktur: "Rina Wulandari, M.Pd", jp: 8, modulSelesai: 3, totalModul: 3, kategori: "Asesmen" },
    { id: "c3", judul: "Literasi Data untuk Pimpinan Unit", instruktur: "Bima Saputra, M.Kom", jp: 10, modulSelesai: 1, totalModul: 4, kategori: "Kepemimpinan" },
  ] as LmsCourse[],
  submissions: [
    { id: "s1", peserta: "Dewi Lestari", kursus: "Desain Pembelajaran Digital", tugas: "Rencana Modul Hybrid", status: "Menunggu Nilai" as const, skor: null },
    { id: "s2", peserta: "Agus Setiawan", kursus: "Literasi Data", tugas: "Analisis Dashboard Semester", status: "Menunggu Nilai" as const, skor: null },
    { id: "s3", peserta: "Tika Amalia", kursus: "Manajemen Kelas", tugas: "Rubrik Penilaian Esai", status: "Lulus" as const, skor: 94 },
  ] as LmsSubmission[],
};

// ---------------------------------------------------------------------------
// 4. Catering App Demo Seed
// ---------------------------------------------------------------------------
export interface CateringDelivery {
  id: string;
  pelanggan: string;
  paket: string;
  porsi: number;
  hargaSatuan: number;
  status: "Terjadwal" | "Dikirim" | "Selesai";
}

export interface CateringExpense {
  id: string;
  item: string;
  kategori: "Bahan Baku" | "Kemasan" | "Operasional";
  nominal: number;
  tanggal: string;
}

export const INITIAL_CATERING = {
  deliveries: [
    { id: "cd1", pelanggan: "PT Nusantara Tech", paket: "Box Eksekutif", porsi: 85, hargaSatuan: 35000, status: "Selesai" as const },
    { id: "cd2", pelanggan: "Akademi Cendekia", paket: "Makan Siang Harian", porsi: 160, hargaSatuan: 22000, status: "Dikirim" as const },
    { id: "cd3", pelanggan: "Klinik Sehat Sentosa", paket: "Menu Diet Seimbang", porsi: 45, hargaSatuan: 32000, status: "Terjadwal" as const },
  ] as CateringDelivery[],
  expenses: [
    { id: "ce1", item: "Beras Premium 100kg", kategori: "Bahan Baku" as const, nominal: 1450000, tanggal: "05 Jan 2027" },
    { id: "ce2", item: "Daging Ayam & Sayur Segar", kategori: "Bahan Baku" as const, nominal: 2150000, tanggal: "06 Jan 2027" },
    { id: "ce3", item: "Lunch Box Kraft 500 pcs", kategori: "Kemasan" as const, nominal: 650000, tanggal: "06 Jan 2027" },
  ] as CateringExpense[],
  stocks: [
    { nama: "Beras Premium", stok: 78, satuan: "kg", min: 40 },
    { nama: "Minyak Goreng", stok: 18, satuan: "liter", min: 25 },
    { nama: "Box Kraft", stok: 340, satuan: "pcs", min: 200 },
    { nama: "Bumbu Dasar Merah", stok: 12, satuan: "kg", min: 8 },
  ],
};

// ---------------------------------------------------------------------------
// 5. Mini-ERP Demo Seed
// ---------------------------------------------------------------------------
export interface ErpProduct {
  id: string;
  sku: string;
  nama: string;
  kategori: string;
  harga: number;
  hpp: number;
  stok: number;
}

export interface ErpJournal {
  id: string;
  tanggal: string;
  keterangan: string;
  unit: string;
  debitAkun: string;
  kreditAkun: string;
  nominal: number;
}

export const INITIAL_ERP = {
  products: [
    { id: "p1", sku: "MRT-01", nama: "Air Mineral 600ml", kategori: "Minuman", harga: 4000, hpp: 2500, stok: 48 },
    { id: "p2", sku: "MRT-02", nama: "Kopi Susu Dingin", kategori: "Minuman", harga: 15000, hpp: 8000, stok: 22 },
    { id: "p3", sku: "MRT-03", nama: "Roti Gandum Cokelat", kategori: "Snack", harga: 12000, hpp: 7000, stok: 16 },
    { id: "p4", sku: "MRT-04", nama: "Paket Makan Siang", kategori: "Katering", harga: 25000, hpp: 16000, stok: 30 },
    { id: "p5", sku: "MRT-05", nama: "Buku Catatan A5", kategori: "ATK", harga: 18000, hpp: 10000, stok: 25 },
    { id: "p6", sku: "MRT-06", nama: "Pulpen Gel Hitam", kategori: "ATK", harga: 6000, hpp: 3000, stok: 60 },
  ] as ErpProduct[],
  journals: [
    { id: "j1", tanggal: "05 Jan 2027", keterangan: "Setoran Modal Kas Operasional", unit: "PUSAT", debitAkun: "1101 Kas", kreditAkun: "3101 Modal", nominal: 15000000 },
    { id: "j2", tanggal: "06 Jan 2027", keterangan: "Tagihan Katering Divisi A", unit: "KATERING", debitAkun: "1205 Piutang Lembaga", kreditAkun: "4201 Pendapatan Katering", nominal: 2450000 },
    { id: "j3", tanggal: "06 Jan 2027", keterangan: "Pembayaran SPP Kelas Bimbel", unit: "BIMBEL", debitAkun: "1102 Bank", kreditAkun: "4401 Pendapatan Bimbel", nominal: 1200000 },
  ] as ErpJournal[],
};

// ---------------------------------------------------------------------------
// 6. Approval Workflow Demo Seed
// ---------------------------------------------------------------------------
export interface ApprovalRequest {
  id: string;
  kode: string;
  pemohon: string;
  judul: string;
  jenisForm: string;
  tahapSaatIni: number;
  totalTahap: number;
  status: "Menunggu" | "Revisi" | "Disetujui" | "Ditolak";
  riwayat: string[];
}

export const INITIAL_APPROVAL = {
  fields: [
    { id: "f1", label: "Nama Kegiatan / Pengadaan", type: "Teks", required: true },
    { id: "f2", label: "Estimasi Anggaran (Rp)", type: "Angka", required: true },
    { id: "f3", label: "Tanggal Dibutuhkan", type: "Tanggal", required: true },
    { id: "f4", label: "Lampiran Proposal (PDF)", type: "File", required: false },
  ],
  requests: [
    { id: "a1", kode: "REQ-2027-014", pemohon: "Arif Rahman", judul: "Pengadaan Router WiFi Gedung B", jenisForm: "Pengadaan Barang", tahapSaatIni: 2, totalTahap: 3, status: "Menunggu" as const, riwayat: ["Diajukan oleh Arif Rahman", "Diverifikasi Atasan Unit (Tahap 1)"] },
    { id: "a2", kode: "REQ-2027-015", pemohon: "Maya Sari", judul: "Izin Kegiatan Seminar Karir", jenisForm: "Proposal Kegiatan", tahapSaatIni: 1, totalTahap: 2, status: "Menunggu" as const, riwayat: ["Diajukan oleh Maya Sari"] },
    { id: "a3", kode: "REQ-2027-011", pemohon: "Deni Wijaya", judul: "Reimbursement Transport Rapat", jenisForm: "Klaim Keuangan", tahapSaatIni: 2, totalTahap: 2, status: "Disetujui" as const, riwayat: ["Diajukan oleh Deni Wijaya", "Disetujui Kabid Keuangan"] },
  ] as ApprovalRequest[],
};

// ---------------------------------------------------------------------------
// 7. Qur'an Learning Demo Seed (Standalone Sandbox Adapter)
// ---------------------------------------------------------------------------
export interface QuranStudent {
  id: string;
  nama: string;
  halaqah: string;
  level: string;
  targetJuz: string;
  kehadiranPct: number;
  rataSkor: number;
  setoranTerakhir: string;
  status: "Lancar" | "Perlu Pendampingan" | "Siap Munaqasyah";
}

export interface QuranLog {
  id: string;
  santri: string;
  jenis: "Ziyadah" | "Muraja'ah" | "Tilawah";
  materi: string;
  skorMakhraj: number;
  skorTajwid: number;
  tanggal: string;
}

export const INITIAL_QURAN = {
  students: [
    { id: "q1", nama: "Aisyah Humaira", halaqah: "Halaqah Aisyah 1", level: "Jilid 5", targetJuz: "Juz 30 (78%)", kehadiranPct: 96, rataSkor: 91, setoranTerakhir: "An-Naba 1–20", status: "Siap Munaqasyah" as const },
    { id: "q2", nama: "Muhammad Rayyan", halaqah: "Halaqah Zaid 2", level: "Al-Qur'an", targetJuz: "Juz 29 (45%)", kehadiranPct: 92, rataSkor: 86, setoranTerakhir: "Al-Mulk 1–15", status: "Lancar" as const },
    { id: "q3", nama: "Khansa Azzahra", halaqah: "Halaqah Aisyah 1", level: "Jilid 3", targetJuz: "Juz 30 (30%)", kehadiranPct: 84, rataSkor: 74, setoranTerakhir: "Hal. 18 baris 1–5", status: "Perlu Pendampingan" as const },
    { id: "q4", nama: "Zaki Al-Farizi", halaqah: "Halaqah Zaid 2", level: "Gharib", targetJuz: "Juz 30 (90%)", kehadiranPct: 98, rataSkor: 94, setoranTerakhir: "At-Takwir 1–29", status: "Siap Munaqasyah" as const },
  ] as QuranStudent[],
  logs: [
    { id: "ql1", santri: "Aisyah Humaira", jenis: "Ziyadah" as const, materi: "QS. An-Naba 1–20", skorMakhraj: 92, skorTajwid: 90, tanggal: "06 Jan 2027" },
    { id: "ql2", santri: "Muhammad Rayyan", jenis: "Muraja'ah" as const, materi: "QS. Al-Mulk 1–15", skorMakhraj: 85, skorTajwid: 87, tanggal: "06 Jan 2027" },
    { id: "ql3", santri: "Khansa Azzahra", jenis: "Tilawah" as const, materi: "Jilid 3 Hal. 18", skorMakhraj: 76, skorTajwid: 72, tanggal: "05 Jan 2027" },
  ] as QuranLog[],
};
