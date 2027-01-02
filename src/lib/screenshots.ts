export interface DemoScreenshotMeta {
  src: string;
  caption: string;
  viewLabel: string;
}

const DEMO_SCREENSHOTS: Record<string, DemoScreenshotMeta> = {
  hrms: {
    src: "/screenshots/hrms.webp",
    caption:
      "Antarmuka portal HRMS — manajemen pegawai, presensi, cuti bertingkat, evaluasi kinerja, dan penggajian.",
    viewLabel: "Portal Masuk",
  },
  connect: {
    src: "/screenshots/connect.webp",
    caption:
      "Antarmuka Connect Suite untuk arsip persuratan dinas, disposisi dokumen, dan pelacakan KPI kuartalan.",
    viewLabel: "Portal Masuk",
  },
  lms: {
    src: "/screenshots/lms.webp",
    caption:
      "Antarmuka platform LMS dengan dukungan SSO HRMS, modul video/PDF, asesmen, dan sertifikat QR.",
    viewLabel: "Portal Masuk",
  },
  catering: {
    src: "/screenshots/catering.webp",
    caption:
      "Halaman profil publik katering korporat & pabrik lengkap dengan navigasi katalog menu dan pemesanan.",
    viewLabel: "Halaman Publik",
  },
  "mini-erp": {
    src: "/screenshots/mini-erp.webp",
    caption:
      "Antarmuka panel manajemen unit usaha Mini-ERP: POS retail, katering, pembiayaan, dan akuntansi terpadu.",
    viewLabel: "Portal Masuk",
  },
  approval: {
    src: "/screenshots/approval.webp",
    caption:
      "Antarmuka sistem workflow persetujuan dokumen multi-level dengan form builder dinamis dan audit trail.",
    viewLabel: "Portal Masuk",
  },
  "quran-learning": {
    src: "/screenshots/quran-learning.webp",
    caption:
      "Dashboard halaqah & mutaba'ah setoran santri lengkap dengan evaluasi makhraj, tajwid, dan progres capaian.",
    viewLabel: "Dashboard",
  },
};

export function getDemoScreenshot(slug: string): DemoScreenshotMeta | null {
  return DEMO_SCREENSHOTS[slug] ?? null;
}
