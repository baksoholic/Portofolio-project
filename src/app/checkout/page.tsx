import { Navbar } from "@/components/storefront/navbar";
import { CartDrawer } from "@/components/storefront/cart-drawer";
import { Footer } from "@/components/storefront/footer";
import { CheckoutClient } from "@/components/storefront/checkout-client";
import { getPublishedProducts, getSiteSettings } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const [settings, products] = await Promise.all([
    getSiteSettings(),
    getPublishedProducts(),
  ]);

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
        <CheckoutClient paymentMode={settings.paymentMode} domain={settings.domain} />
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
