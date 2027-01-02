import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { loadEmailBrandContext } from "@/lib/email";
import {
  buildDemoAccessEmail,
  buildOrderEmail,
  buildSmtpTestEmail,
  type EmailTheme,
} from "@/lib/email-templates";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const template = (req.nextUrl.searchParams.get("template") || "DEMO_ACCESS").toUpperCase();
  const themeParam = req.nextUrl.searchParams.get("theme");
  const themeOverride: EmailTheme | undefined =
    themeParam === "dark" || themeParam === "editorial" ? themeParam : undefined;

  const brand = await loadEmailBrandContext({ emailTheme: themeOverride });
  const baseUrl = (brand.websiteUrl || `https://${brand.domain}`).replace(/\/+$/, "");

  const sampleItems = [
    {
      productName: "HRMS (Human Resource Management System)",
      packageName: "Paket Lisensi & Setup Server",
      quantity: 1,
      lineTotalIdr: 4500000,
      isCustomQuote: false,
    },
    {
      productName: "Add-on Layanan",
      packageName: "Migrasi Data & Pelatihan Admin",
      quantity: 1,
      lineTotalIdr: 1500000,
      isCustomQuote: false,
    },
  ];

  const baseOrder = {
    invoiceNumber: "INV-20270102-8K4M",
    customerName: "Budi Santoso",
    customerEmail: "budi.santoso@contoh-lembaga.id",
    organization: "PT Nusantara Digital",
    totalIdr: 6000000,
    createdAt: new Date(),
    items: sampleItems,
    orderUrl: `${baseUrl}/order/INV-20270102-8K4M`,
  };

  let rendered: { subject: string; html: string };

  switch (template) {
    case "INVOICE_CREATED":
      rendered = buildOrderEmail(
        "INVOICE_CREATED",
        { ...baseOrder, status: "PENDING" },
        brand
      );
      break;
    case "PAYMENT_PAID":
      rendered = buildOrderEmail(
        "PAYMENT_PAID",
        {
          ...baseOrder,
          status: "PAID",
          paymentMethod: "QRIS / Virtual Account",
          paidAt: new Date(),
        },
        brand
      );
      break;
    case "PAYMENT_EXPIRED":
      rendered = buildOrderEmail(
        "PAYMENT_EXPIRED",
        { ...baseOrder, status: "EXPIRED" },
        brand
      );
      break;
    case "PAYMENT_FAILED":
      rendered = buildOrderEmail(
        "PAYMENT_FAILED",
        { ...baseOrder, status: "FAILED", paymentMethod: "Bank Transfer" },
        brand
      );
      break;
    case "SMTP_TEST":
      rendered = buildSmtpTestEmail(
        {
          host: "smtp.gmail.com",
          port: 587,
          secure: false,
          user: brand.contactEmail,
          fromName: brand.brandName,
          fromEmail: brand.contactEmail,
          testedAt: new Date(),
        },
        brand
      );
      break;
    default:
      rendered = buildDemoAccessEmail(
        {
          recipientName: "Budi Santoso",
          recipientEmail: "budi.santoso@contoh-lembaga.id",
          organization: "Yayasan Pendidikan Nusantara",
          productName: "HRMS (Human Resource Management System)",
          productSlug: "hrms",
          demoUrl: `https://hrms.${brand.domain}`,
          productDetailUrl: `${baseUrl}/products/hrms`,
          requiresLogin: true,
          demoEmail: `admin.demo@${brand.domain}`,
          demoPassword: "••••••••••••",
          demoNotes:
            "Gunakan akun Admin Demo untuk mencoba seluruh modul SDM, presensi, cuti, evaluasi kinerja, dan payroll sandbox.",
        },
        brand
      );
      break;
  }

  return NextResponse.json({
    template,
    theme: brand.emailTheme,
    subject: rendered.subject,
    html: rendered.html,
  });
}
