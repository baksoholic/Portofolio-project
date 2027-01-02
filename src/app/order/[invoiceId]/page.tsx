import { notFound } from "next/navigation";
import { Navbar } from "@/components/storefront/navbar";
import { CartDrawer } from "@/components/storefront/cart-drawer";
import { Footer } from "@/components/storefront/footer";
import { OrderStatusClient } from "@/components/storefront/order-status-client";
import { db } from "@/lib/db";
import { getPublishedProducts, getSiteSettings } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function OrderStatusPage({
  params,
}: {
  params: Promise<{ invoiceId: string }>;
}) {
  const { invoiceId } = await params;
  const decodedInvoice = decodeURIComponent(invoiceId);

  const [settings, products, order] = await Promise.all([
    getSiteSettings(),
    getPublishedProducts(),
    db.order.findUnique({
      where: { invoiceNumber: decodedInvoice },
      include: {
        items: true,
        emailLogs: { orderBy: { createdAt: "desc" }, take: 10 },
      },
    }),
  ]);

  if (!order) notFound();

  const serializedOrder = {
    ...order,
    createdAt: order.createdAt.toISOString(),
    paidAt: order.paidAt ? order.paidAt.toISOString() : null,
    emailLogs: order.emailLogs.map((l) => ({
      ...l,
      createdAt: l.createdAt.toISOString(),
    })),
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar
        brandName={settings.brandName}
        domain={settings.domain}
        demoGateEnabled={settings.demoGateEnabled}
        products={products.map((p) => ({
          slug: p.slug,
          name: p.name,
          category: p.category,
          demoUrl: p.demoUrl,
          demoEnabled: p.demoEnabled,
        }))}
      />
      <CartDrawer />

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <OrderStatusClient
          initialOrder={serializedOrder}
          brandName={settings.brandName}
          domain={settings.domain}
          whatsappNumber={settings.whatsappNumber}
          paymentMode={settings.paymentMode}
        />
      </main>

      <Footer
        settings={settings}
        products={products.map((p) => ({
          slug: p.slug,
          name: p.name,
          demoUrl: p.demoUrl,
          demoEnabled: p.demoEnabled,
        }))}
      />
    </div>
  );
}
