import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid"),
  password: z.string().min(6, "Kata sandi minimal 6 karakter"),
});

export const siteSettingSchema = z.object({
  brandName: z.string().trim().min(2).max(80),
  domain: z.string().trim().min(3).max(120),
  tagline: z.string().trim().min(4).max(180),
  heroTitle: z.string().trim().min(6).max(160),
  heroSubtitle: z.string().trim().min(10).max(400),
  contactEmail: z.string().trim().email(),
  whatsappNumber: z.string().trim().min(8).max(25),
  githubUrl: z.string().trim().max(250).optional().default(""),
  linkedinUrl: z.string().trim().max(250).optional().default(""),
  instagramUrl: z.string().trim().max(250).optional().default(""),
  websiteUrl: z.string().trim().max(250).optional().default(""),
  priceDisplayMode: z.enum(["SHOW_PRICE", "CONTACT_FOR_PRICE", "AUTO"]),
  paymentMode: z.enum(["mock", "production"]),
  footerNote: z.string().trim().max(200).optional().default(""),
  demoGateEnabled: z.boolean().optional(),
  smtpEnabled: z.boolean().optional(),
  smtpHost: z.string().trim().max(160).optional(),
  smtpPort: z.number().int().min(1).max(65535).optional(),
  smtpSecure: z.boolean().optional(),
  smtpUser: z.string().trim().max(160).optional(),
  smtpPass: z.string().max(200).optional(),
  clearSmtpPass: z.boolean().optional(),
  smtpFromName: z.string().trim().max(120).optional(),
  smtpFromEmail: z.string().trim().max(160).optional(),
  emailTheme: z.enum(["editorial", "dark"]).optional(),
  heroStats: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(60),
        value: z.number().finite().min(0).max(999999),
        suffix: z.string().trim().max(10).default(""),
        note: z.string().trim().max(80).default(""),
      })
    )
    .optional(),
});

export const productSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Slug hanya boleh huruf kecil, angka, dan tanda hubung (-)"),
  name: z.string().trim().min(3).max(140),
  caseStudySublabel: z.string().trim().max(120).nullable().optional(),
  category: z.enum(["SDM & Operasional", "Pendidikan", "Bisnis & F&B", "Workflow"]),
  shortSummary: z.string().trim().min(10).max(320),
  fullDescription: z.string().trim().min(10).max(3000),
  features: z.array(z.string().trim().min(1)).default([]),
  modules: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        desc: z.string().trim().max(200).default(""),
      })
    )
    .default([]),
  techStack: z.array(z.string().trim().min(1)).default([]),
  serverRequirements: z.string().trim().min(3).max(300),
  installEstimate: z.string().trim().min(2).max(100),
  accentToken: z.enum(["indigo", "violet", "cyan"]).default("indigo"),
  bentoSpan: z.enum(["wide", "normal", "tall"]).default("normal"),
  demoEnabled: z.boolean().default(true),
  demoUrl: z
    .string()
    .trim()
    .min(1)
    .max(300)
    .refine(
      (val) => val.startsWith("/") || val.startsWith("https://") || val.startsWith("http://"),
      "URL demo harus diawali '/', 'https://', atau 'http://'"
    ),
  demoAccountEmail: z.string().trim().max(160).optional().default(""),
  demoAccountPassword: z.string().max(160).optional(),
  clearDemoPassword: z.boolean().optional(),
  demoNotes: z.string().trim().max(600).optional().default(""),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("PUBLISHED"),
  sortOrder: z.number().int().min(0).max(999).default(0),
});

export const pricingPackageSchema = z.object({
  productId: z.string().trim().nullable().optional(),
  name: z.string().trim().min(3).max(140),
  type: z.enum(["LICENSE", "INSTALLATION", "CUSTOMIZATION", "ADDON"]),
  description: z.string().trim().max(500).default(""),
  priceIdr: z.number().int().min(0).max(2000000000),
  compareAtPrice: z.number().int().min(0).max(2000000000).nullable().optional(),
  isPriceVisible: z.boolean().default(true),
  deliveryEstimate: z.string().trim().max(120).default("Sesuai kesepakatan"),
  benefits: z.array(z.string().trim().min(1)).default([]),
  isRecommended: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(0),
});

export const faqSchema = z.object({
  question: z.string().trim().min(5).max(300),
  answer: z.string().trim().min(10).max(2000),
  sortOrder: z.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});

export const checkoutSchema = z.object({
  customerName: z.string().trim().min(2, "Nama lengkap minimal 2 karakter").max(120),
  customerEmail: z.string().trim().email("Format email tidak valid").max(160),
  customerPhone: z
    .string()
    .trim()
    .min(8, "Nomor WhatsApp/telepon tidak valid")
    .max(25)
    .regex(/^[0-9+\-\s()]+$/, "Nomor telepon hanya boleh berisi angka dan +, -, spasi"),
  organization: z.string().trim().max(160).optional().default(""),
  notes: z.string().trim().max(1500).optional().default(""),
  items: z
    .array(
      z.object({
        packageId: z.string().trim().min(1),
        quantity: z.number().int().min(1).max(20).default(1),
      })
    )
    .min(1, "Pilih minimal satu paket atau layanan"),
});

export const orderStatusUpdateSchema = z.object({
  status: z.enum(["PENDING", "PAID", "EXPIRED", "FAILED"]),
  paymentMethod: z.string().trim().max(80).optional(),
  resendEmail: z.boolean().optional().default(false),
});

export const resendEmailSchema = z.object({
  templateType: z
    .enum(["INVOICE_CREATED", "PAYMENT_PAID", "PAYMENT_EXPIRED", "PAYMENT_FAILED"])
    .optional(),
});

export const demoAccessSchema = z.object({
  productSlug: z.string().trim().min(1).max(80),
  fullName: z.string().trim().min(2, "Nama lengkap minimal 2 karakter").max(120),
  email: z.string().trim().email("Format email tidak valid").max(160),
  phone: z
    .string()
    .trim()
    .min(8, "Nomor kontak/WhatsApp minimal 8 digit")
    .max(25)
    .regex(/^[0-9+\-\s()]+$/, "Nomor kontak hanya boleh berisi angka, +, -, atau spasi"),
  organization: z.string().trim().min(2, "Nama lembaga/perusahaan minimal 2 karakter").max(160),
  website: z.string().max(200).optional().default(""), // honeypot field
});

export const smtpTestSchema = z.object({
  toEmail: z.string().trim().email("Email tujuan tes tidak valid").max(160),
  host: z.string().trim().min(1).max(160).optional(),
  port: z.number().int().min(1).max(65535).optional(),
  secure: z.boolean().optional(),
  user: z.string().trim().max(160).optional(),
  pass: z.string().max(200).optional(),
  fromName: z.string().trim().max(120).optional(),
  fromEmail: z.string().trim().max(160).optional(),
});
