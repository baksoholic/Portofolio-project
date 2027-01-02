import { notFound } from "next/navigation";
import { Navbar } from "@/components/storefront/navbar";
import { CartDrawer } from "@/components/storefront/cart-drawer";
import { Footer } from "@/components/storefront/footer";
import { OrderStatusClient } from "@/components/storefront/order-status-client";
import { getAdminSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { getPublishedProducts, getSiteSettings } from "@/lib/queries";
import {
  maskEmail,
  maskName,
  maskPhone,
  verifyOrderAccessToken,
} from "@/lib/security";

export const dynamic = "force-dynamic";

export default async function OrderStatusPage({
  params,
  searchParams,
}: {
  params: Promise<{ invoiceId: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const [{ invoiceId }, query] = await Promise.all([params, searchParams]);
  const decodedInvoice = decodeURIComponent(invoiceId);
  const accessToken = typeof query.token === "string" ? query.token : "";

  const [adminSession, settings, products, order] = await Promise.all([
    getAdminSession(),
    getSiteSettings(),
    getPublishedProducts(),
    db.order.findUnique({
      where: { invoiceNumber: decodedInvoice },
      include: {
        items: true,
        emailLogs: {
          orderBy: { createdAt: "desc" },
          take: 10,
          select: {
            id: true,
            templateType: true,
            status: true,
            provider: true,
            createdAt: true,
          },
        },
      },
    }),
  ]);

  if (!order) notFound();

  const isAuthorized = Boolean(adminSession) || verifyOrderAccessToken(order.invoiceNumber, accessToken);
  const canSimulateMock =
    isAuthorized &&
    settings.paymentMode === "mock" &&
    order.paymentProvider === "mock" &&
    process.env.PAYMENT_MODE !== "production";

  const serializedOrder = {
    id: order.id,
    invoiceNumber: order.invoiceNumber,
    customerName: isAuthorized ? order.customerName : maskName(order.customerName),
    customerEmail: isAuthorized ? order.customerEmail : maskEmail(order.customerEmail),
    customerPhone: isAuthorized ? order.customerPhone : maskPhone(order.customerPhone),
    organization: isAuthorized ? order.organization : "",
    notes: isAuthorized ? order.notes : "",
    totalIdr: order.totalIdr,
    status: order.status,
    paymentProvider: order.paymentProvider,
    paymentMethod: order.paymentMethod,
    paymentUrl: isAuthorized ? order.paymentUrl : null,
    createdAt: order.createdAt.toISOString(),
    paidAt: order.paidAt ? order.paidAt.toISOString() : null,
    items: order.items,
    emailLogs: isAuthorized
      ? order.emailLogs.map((l) => ({
          ...l,
          createdAt: l.createdAt.toISOString(),
        }))
      : [],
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
          accessToken={isAuthorized ? accessToken : ""}
          isAuthorized={isAuthorized}
          canSimulateMock={canSimulateMock}
          brandName={settings.brandName}
          domain={settings.domain}
          whatsappNumber={settings.whatsappNumber}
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
