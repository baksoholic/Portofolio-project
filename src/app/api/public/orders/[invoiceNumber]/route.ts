import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSiteSettings } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ invoiceNumber: string }> }
) {
  try {
    const { invoiceNumber } = await context.params;
    const [order, settings] = await Promise.all([
      db.order.findUnique({
        where: { invoiceNumber },
        include: {
          items: true,
          emailLogs: {
            orderBy: { createdAt: "desc" },
            take: 10,
          },
        },
      }),
      getSiteSettings(),
    ]);

    if (!order) {
      return NextResponse.json({ error: "Invoice tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({
      order,
      settings: {
        brandName: settings.brandName,
        domain: settings.domain,
        contactEmail: settings.contactEmail,
        whatsappNumber: settings.whatsappNumber,
        paymentMode: settings.paymentMode,
      },
    });
  } catch (err) {
    console.error("GET /api/public/orders/[invoiceNumber] error:", err);
    return NextResponse.json({ error: "Gagal mengambil detail pesanan." }, { status: 500 });
  }
}
