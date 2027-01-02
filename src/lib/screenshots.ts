export interface DemoScreenshotMeta {
  src: string;
  caption: string;
  viewLabel: string;
}

const DEMO_SCREENSHOTS: Record<string, DemoScreenshotMeta> = {
  hrms: {
    src: "/screenshots/hrms.webp",
    caption: "Portal login & identitas HRMS sandbox terisolasi — manajemen pegawai, presensi, cuti, dan penggajian.",
    viewLabel: "Portal Masuk",
  },
  connect: {
    src: "/screenshots/connect.webp",
    caption: "Ruang akses Connect Suite untuk arsip persuratan dinas, disposisi, dan pelacakan KPI kuartalan.",
    viewLabel: "Portal Masuk",
  },
  lms: {
    src: "/screenshots/lms.webp",
    caption: "Portal pembelajaran LMS dengan dukungan SSO HRMS, modul video/PDF, asesmen, dan sertifikat QR.",
    viewLabel: "Portal Masuk",
  },
  catering: {
    src: "/screenshots/catering.webp",
    caption: "Halaman profil publik katering korporat & pabrik dengan CTA pemesanan serta akses portal staff/admin.",
    viewLabel: "Halaman Publik",
  },
  "mini-erp": {
    src: "/screenshots/mini-erp.webp",
    caption: "Gerbang panel manajemen unit usaha Mini-ERP: POS retail, katering, pembiayaan, dan akuntansi terpadu.",
    viewLabel: "Portal Masuk",
  },
  approval: {
    src: "/screenshots/approval.webp",
    caption: "Halaman masuk sistem workflow persetujuan dokumen multi-level dengan form builder dinamis.",
    viewLabel: "Portal Masuk",
  },
  "quran-learning": {
    src: "/screenshots/quran-learning.webp",
    caption: "Dashboard interaktif halaqah & mutaba'ah setoran santri lengkap dengan evaluasi makhraj dan tajwid.",
    viewLabel: "Dashboard Sandbox",
  },
};

export function getDemoScreenshot(slug: string): DemoScreenshotMeta | null {
  return DEMO_SCREENSHOTS[slug] ?? null;
}

export function getDisplayHost(demoUrl: string, domain: string): string {
  if (demoUrl.startsWith("http://") || demoUrl.startsWith("https://")) {
    try {
      const parsed = new URL(demoUrl);
      return `${parsed.host}${parsed.pathname === "/" ? "" : parsed.pathname}`;
    } catch {
      return demoUrl;
    }
  }
  return `${domain}${demoUrl}`;
}
