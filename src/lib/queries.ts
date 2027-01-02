import { db } from "./db";
import { safeJsonParse } from "./utils";

export interface HeroStat {
  label: string;
  value: number;
  suffix: string;
  note: string;
}

export interface ProductModule {
  name: string;
  desc: string;
}

export interface PublicSiteSetting {
  id: string;
  brandName: string;
  domain: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  contactEmail: string;
  whatsappNumber: string;
  githubUrl: string;
  linkedinUrl: string;
  instagramUrl: string;
  websiteUrl: string;
  priceDisplayMode: "SHOW_PRICE" | "CONTACT_FOR_PRICE" | "AUTO";
  paymentMode: "mock" | "production";
  demoGateEnabled: boolean;
  heroStats: HeroStat[];
  footerNote: string;
}

export async function getSiteSettings(): Promise<PublicSiteSetting> {
  const row = await db.siteSetting.findUnique({ where: { id: "default" } });
  const defaultStats: HeroStat[] = [
    { label: "Sistem Siap Deploy", value: 7, suffix: "+", note: "Bundle demo interaktif" },
    { label: "Modul Bisnis Terintegrasi", value: 48, suffix: "+", note: "SDM, LMS, ERP, Approval" },
    { label: "Efisiensi Operasional", value: 70, suffix: "%", note: "Estimasi penghematan waktu" },
    { label: "Mode Sandbox Aman", value: 100, suffix: "%", note: "Data dummy terisolasi" },
  ];

  if (!row) {
    return {
      id: "default",
      brandName: "Educatech",
      domain: "educatech.my.id",
      tagline: "Sistem Aplikasi Siap Pakai, Instalasi & Kustomisasi End-to-End",
      heroTitle: "Bangun Infrastruktur Digital Institusi & Bisnis Lebih Cepat",
      heroSubtitle:
        "7 sistem perangkat lunak siap produksi dengan demo interaktif terisolasi, siap di-deploy ke server Anda atau dikustomisasi sesuai alur kerja.",
      contactEmail: "halo@educatech.my.id",
      whatsappNumber: "6281234567890",
      githubUrl: "https://github.com/baksoholic",
      linkedinUrl: "",
      instagramUrl: "",
      websiteUrl: "https://educatech.my.id",
      priceDisplayMode: "AUTO",
      paymentMode: "mock",
      demoGateEnabled: true,
      heroStats: defaultStats,
      footerNote: "Independent Software Engineer & Systems Architect — educatech.my.id",
    };
  }

  return {
    id: row.id,
    brandName: row.brandName,
    domain: row.domain,
    tagline: row.tagline,
    heroTitle: row.heroTitle,
    heroSubtitle: row.heroSubtitle,
    contactEmail: row.contactEmail,
    whatsappNumber: row.whatsappNumber,
    githubUrl: row.githubUrl,
    linkedinUrl: row.linkedinUrl,
    instagramUrl: row.instagramUrl,
    websiteUrl: row.websiteUrl,
    priceDisplayMode: (row.priceDisplayMode as PublicSiteSetting["priceDisplayMode"]) || "AUTO",
    paymentMode: row.paymentMode === "production" ? "production" : "mock",
    demoGateEnabled: row.demoGateEnabled,
    heroStats: safeJsonParse<HeroStat[]>(row.heroStatsJson, defaultStats),
    footerNote: row.footerNote,
  };
}

export async function getPublishedProducts() {
  const rows = await db.product.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: {
      pricingPackages: {
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      },
    },
  });

  return rows.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    caseStudySublabel: p.caseStudySublabel,
    category: p.category,
    shortSummary: p.shortSummary,
    fullDescription: p.fullDescription,
    serverRequirements: p.serverRequirements,
    installEstimate: p.installEstimate,
    accentToken: p.accentToken,
    bentoSpan: p.bentoSpan,
    sourceFolder: p.sourceFolder,
    demoAdapterType: p.demoAdapterType,
    demoEnabled: p.demoEnabled,
    demoUrl: p.demoUrl,
    status: p.status,
    sortOrder: p.sortOrder,
    features: safeJsonParse<string[]>(p.featuresJson, []),
    modules: safeJsonParse<ProductModule[]>(p.modulesJson, []),
    techStack: safeJsonParse<string[]>(p.techStackJson, []),
    pricingPackages: p.pricingPackages.map((pkg) => ({
      ...pkg,
      benefits: safeJsonParse<string[]>(pkg.benefitsJson, []),
    })),
  }));
}

export async function getGlobalPackages() {
  const rows = await db.pricingPackage.findMany({
    where: { productId: null, isActive: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return rows.map((pkg) => ({
    ...pkg,
    benefits: safeJsonParse<string[]>(pkg.benefitsJson, []),
  }));
}

export async function getActiveFaqs() {
  return db.faqItem.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
}

export async function getProductBySlug(slug: string) {
  const product = await db.product.findUnique({
    where: { slug },
    include: {
      pricingPackages: {
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      },
    },
  });

  if (!product) return null;

  const addons = await db.pricingPackage.findMany({
    where: { productId: null, type: "ADDON", isActive: true },
    orderBy: [{ sortOrder: "asc" }],
  });

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    caseStudySublabel: product.caseStudySublabel,
    category: product.category,
    shortSummary: product.shortSummary,
    fullDescription: product.fullDescription,
    serverRequirements: product.serverRequirements,
    installEstimate: product.installEstimate,
    accentToken: product.accentToken,
    bentoSpan: product.bentoSpan,
    sourceFolder: product.sourceFolder,
    demoAdapterType: product.demoAdapterType,
    demoEnabled: product.demoEnabled,
    demoUrl: product.demoUrl,
    status: product.status,
    sortOrder: product.sortOrder,
    features: safeJsonParse<string[]>(product.featuresJson, []),
    modules: safeJsonParse<ProductModule[]>(product.modulesJson, []),
    techStack: safeJsonParse<string[]>(product.techStackJson, []),
    pricingPackages: product.pricingPackages.map((pkg) => ({
      ...pkg,
      benefits: safeJsonParse<string[]>(pkg.benefitsJson, []),
    })),
    addons: addons.map((pkg) => ({
      ...pkg,
      benefits: safeJsonParse<string[]>(pkg.benefitsJson, []),
    })),
  };
}
