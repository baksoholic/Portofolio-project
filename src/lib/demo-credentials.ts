import { decryptSecret } from "./crypto";

export interface ResolvedDemoCredentials {
  requiresLogin: boolean;
  email: string;
  password: string;
  notes: string;
}

const DEFAULT_DEMO_ACCOUNTS: Record<string, { email: string; requiresLogin: boolean; notes: string }> = {
  hrms: {
    email: "admin.demo@educatech.my.id",
    requiresLogin: true,
    notes: "Gunakan akun Admin Demo untuk mencoba seluruh modul SDM, presensi, cuti, dan payroll sandbox.",
  },
  connect: {
    email: "admin.demo@educatech.my.id",
    requiresLogin: true,
    notes: "Gunakan akun Superadmin Demo untuk eksplorasi persuratan, approval berjenjang, dan KPI tracking.",
  },
  lms: {
    email: "admin.lms@educatech.my.id",
    requiresLogin: true,
    notes: "Gunakan akun Admin LMS Demo untuk mengelola kursus, materi, peserta, dan sertifikat.",
  },
  catering: {
    email: "admin.catering@educatech.my.id",
    requiresLogin: true,
    notes: "Gunakan akun Admin Katering Demo untuk melihat menu, produksi dapur, pesanan, dan kas.",
  },
  "mini-erp": {
    email: "admin.demo@educatech.my.id",
    requiresLogin: true,
    notes: "Gunakan akun Super Admin ERP Demo untuk mencoba POS, stok barang, dan laporan keuangan.",
  },
  approval: {
    email: "admin.approval@educatech.my.id",
    requiresLogin: true,
    notes: "Gunakan akun Super Admin Demo untuk mengelola alur pengajuan dan persetujuan digital.",
  },
  "quran-learning": {
    email: "",
    requiresLogin: false,
    notes: "Demo ini berjalan sebagai sandbox interaktif langsung di browser tanpa memerlukan login.",
  },
};

export function resolveDemoCredentials(product: {
  slug: string;
  demoAccountEmail?: string | null;
  demoAccountPasswordEnc?: string | null;
  demoNotes?: string | null;
}): ResolvedDemoCredentials {
  const fallback = DEFAULT_DEMO_ACCOUNTS[product.slug];
  const defaultPassword = process.env.DEMO_DEFAULT_PASSWORD || "DemoUser#2027";

  const customEmail = (product.demoAccountEmail || "").trim();
  const customPassword = decryptSecret(product.demoAccountPasswordEnc);
  const customNotes = (product.demoNotes || "").trim();

  // If admin explicitly set email or password on the product, use login mode
  if (customEmail || customPassword) {
    return {
      requiresLogin: true,
      email: customEmail || fallback?.email || "admin.demo@educatech.my.id",
      password: customPassword || defaultPassword,
      notes: customNotes || fallback?.notes || "Gunakan kredensial di atas untuk mengakses lingkungan demo.",
    };
  }

  if (fallback && !fallback.requiresLogin) {
    return {
      requiresLogin: false,
      email: "",
      password: "",
      notes: customNotes || fallback.notes,
    };
  }

  return {
    requiresLogin: true,
    email: fallback?.email || "admin.demo@educatech.my.id",
    password: defaultPassword,
    notes: customNotes || fallback?.notes || "Gunakan kredensial di atas untuk mengakses lingkungan demo.",
  };
}

export function resolveAbsoluteDemoUrl(demoUrl: string, domain = "educatech.my.id"): string {
  const trimmed = demoUrl.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || `https://${domain}`).replace(/\/+$/, "");
  const path = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `${baseUrl}${path}`;
}
