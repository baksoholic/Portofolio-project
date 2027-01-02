import { Navbar } from "@/components/storefront/navbar";
import { CartDrawer } from "@/components/storefront/cart-drawer";
import { HeroSection } from "@/components/storefront/hero-section";
import { BentoCatalog } from "@/components/storefront/bento-catalog";
import { DemoGallery } from "@/components/storefront/demo-gallery";
import { PricingSection } from "@/components/storefront/pricing-section";
import { WorkflowSection } from "@/components/storefront/workflow-section";
import { FaqSection } from "@/components/storefront/faq-section";
import { Footer } from "@/components/storefront/footer";
import {
  getActiveFaqs,
  getGlobalPackages,
  getPublishedProducts,
  getSiteSettings,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, products, globalPackages, faqs] = await Promise.all([
    getSiteSettings(),
    getPublishedProducts(),
    getGlobalPackages(),
    getActiveFaqs(),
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

      <main className="flex-1">
        <HeroSection
          domain={settings.domain}
          tagline={settings.tagline}
          heroTitle={settings.heroTitle}
          heroSubtitle={settings.heroSubtitle}
          stats={settings.heroStats}
        />

        <BentoCatalog
          products={products}
          priceDisplayMode={settings.priceDisplayMode}
          demoGateEnabled={settings.demoGateEnabled}
        />

        <DemoGallery
          products={products}
          domain={settings.domain}
          demoGateEnabled={settings.demoGateEnabled}
        />

        <PricingSection
          packages={globalPackages}
          priceDisplayMode={settings.priceDisplayMode}
        />

        <WorkflowSection />

        <FaqSection faqs={faqs} />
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
