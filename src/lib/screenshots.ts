export interface DemoScreenshotView {
  id: string;
  label: string;
  src: string;
  caption: string;
}

export interface DemoScreenshotMeta {
  views: DemoScreenshotView[];
}

const DEMO_SCREENSHOTS: Record<string, DemoScreenshotMeta> = {
  hrms: {
    views: [
      {
        id: "dashboard",
        label: "Dashboard",
        src: "/screenshots/hrms.webp",
        caption:
          "Ringkasan eksekutif HRMS: statistik jumlah pegawai, sebaran gender, unit kerja, dan rekap penggajian bulan berjalan.",
      },
      {
        id: "pegawai",
        label: "Data Pegawai",
        src: "/screenshots/hrms-employees.webp",
        caption:
          "Direktori pegawai lengkap dengan filter unit, status kepegawaian, jabatan, impor CSV, dan ekspor data.",
      },
    ],
  },
  connect: {
    views: [
      {
        id: "dashboard",
        label: "Dashboard KPI",
        src: "/screenshots/connect.webp",
        caption:
          "Overview Connect Suite: statistik surat masuk/keluar, tindak lanjut, analitik persuratan, dan progres capaian KPI.",
      },
      {
        id: "dokumen",
        label: "Dokumen & Surat",
        src: "/screenshots/connect-documents.webp",
        caption:
          "Manajemen dokumen terpusat dengan penomoran otomatis, filter unit/bidang/periode, serta alur persetujuan.",
      },
    ],
  },
  lms: {
    views: [
      {
        id: "analitik",
        label: "Analitik LMS",
        src: "/screenshots/lms.webp",
        caption:
          "Ringkasan pelatihan seluruh unit: rata-rata progres, skor tes kelulusan, sertifikat terbit, dan antrean review tugas.",
      },
      {
        id: "kursus",
        label: "Kelola Kursus",
        src: "/screenshots/lms-courses.webp",
        caption:
          "Katalog dan manajemen kursus multi-unit lengkap dengan modul video/PDF, batas waktu, serta pratinjau materi.",
      },
    ],
  },
  catering: {
    views: [
      {
        id: "dashboard",
        label: "Dashboard",
        src: "/screenshots/catering.webp",
        caption:
          "Dashboard eksekutif katering: penjualan, pengeluaran dapur, estimasi laba bersih, tren 6 bulan, dan invoice belum lunas.",
      },
      {
        id: "pengiriman",
        label: "Pengiriman Harian",
        src: "/screenshots/catering-deliveries.webp",
        caption:
          "Rekap pengiriman porsi harian per customer dan paket menu dengan validasi sebelum ditarik menjadi invoice.",
      },
    ],
  },
  "mini-erp": {
    views: [
      {
        id: "dashboard",
        label: "Dashboard KPI",
        src: "/screenshots/mini-erp.webp",
        caption:
          "Konsolidasi omzet, laba bersih, saldo kas/bank, grafik pendapatan 6 bulan, dan kinerja setiap unit usaha.",
      },
      {
        id: "pos",
        label: "POS Kasir",
        src: "/screenshots/mini-erp-pos.webp",
        caption:
          "Antarmuka kasir retail cepat dengan pencarian/scan barcode, diskon member, e-voucher, dan multi-metode bayar.",
      },
    ],
  },
  approval: {
    views: [
      {
        id: "dashboard",
        label: "Dashboard",
        src: "/screenshots/approval.webp",
        caption:
          "Ringkasan workflow persetujuan: jumlah form aktif, total pengajuan, antrean review, tren 7 hari, dan distribusi status.",
      },
      {
        id: "forms",
        label: "Kelola Form",
        src: "/screenshots/approval-forms.webp",
        caption:
          "Daftar template formulir dinamis aktif lengkap dengan jumlah pengajuan, status publikasi, dan pengelolaan alur.",
      },
    ],
  },
  "quran-learning": {
    views: [
      {
        id: "dashboard",
        label: "Halaqah & Mutaba'ah",
        src: "/screenshots/quran-learning.webp",
        caption:
          "Dashboard pengelolaan pembelajaran Qur'an: statistik santri, input setoran harian, evaluasi makhraj/tajwid, dan log terbaru.",
      },
    ],
  },
};

export function getDemoScreenshot(slug: string): DemoScreenshotMeta | null {
  return DEMO_SCREENSHOTS[slug] ?? null;
}
