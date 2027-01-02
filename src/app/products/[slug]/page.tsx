import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Cpu,
  Layers,
  Server,
  ShieldCheck,
} from "lucide-react";
import { Navbar } from "@/components/storefront/navbar";
import { CartDrawer } from "@/components/storefront/cart-drawer";
import { Footer } from "@/components/storefront/footer";
import { OpenDemoButton } from "@/components/storefront/open-demo-button";
import { ProductPackagesClient } from "@/components/storefront/product-packages-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getProductBySlug, getPublishedProducts, getSiteSettings } from "@/lib/queries";
import { getDemoScreenshot, getDisplayHost } from "@/lib/screenshots";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [settings, allProducts, product] = await Promise.all([
    getSiteSettings(),
    getPublishedProducts(),
    getProductBySlug(slug),
  ]);

  if (!product) notFound();
  const screenshot = getDemoScreenshot(product.slug);
  const displayHost = getDisplayHost(product.demoUrl, settings.domain);

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar
        brandName={settings.brandName}
        domain={settings.domain}
        demoGateEnabled={settings.demoGateEnabled}
        products={allProducts.map((p) => ({
          slug: p.slug,
          name: p.name,
          category: p.category,
          demoUrl: p.demoUrl,
          demoEnabled: p.demoEnabled,
        }))}
      />
      <CartDrawer />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <Link
          href="/#katalog"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke Katalog
        </Link>

        {/* Product Header */}
        <section className="mt-6 rounded-3xl border border-border bg-card p-6 sm:p-10 relative overflow-hidden">
          <div
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-indigo-500/15 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="default">{product.category}</Badge>
                {product.caseStudySublabel && (
                  <Badge variant="cyan">{product.caseStudySublabel}</Badge>
                )}
                <Badge variant="outline" className="font-mono">
                  <ShieldCheck className="h-3 w-3 text-cyan-500" aria-hidden="true" />
                  Demo Sandbox Aman
                </Badge>
              </div>

              <h1 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-4xl">
                {product.name}
              </h1>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
                {product.fullDescription}
              </p>

              <div className="mt-5 flex flex-wrap gap-1.5">
                {product.techStack.map((tech) => (
                  <span
                    key={tech}
                    className="rounded-md border border-border bg-secondary/70 px-2.5 py-1 font-mono text-xs text-foreground"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 lg:min-w-[260px]">
              {product.demoEnabled && (
                <OpenDemoButton
                  slug={product.slug}
                  name={product.name}
                  demoUrl={product.demoUrl}
                  demoGateEnabled={settings.demoGateEnabled}
                />
              )}
              <Button size="lg" variant="outline" asChild>
                <a href="#paket-harga">
                  <Layers className="h-4 w-4" aria-hidden="true" />
                  Pilih Paket & Add-on
                </a>
              </Button>
              <div className="rounded-xl border border-border bg-background/60 p-4 space-y-2 text-xs text-muted-foreground">
                <div className="flex items-start gap-2">
                  <Clock className="h-4 w-4 shrink-0 text-indigo-500 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="font-semibold text-foreground">Estimasi Instalasi</div>
                    <div>{product.installEstimate}</div>
                  </div>
                </div>
                <div className="flex items-start gap-2 pt-1">
                  <Server className="h-4 w-4 shrink-0 text-cyan-500 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="font-semibold text-foreground">Kebutuhan Server</div>
                    <div>{product.serverRequirements}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Screenshot Preview Card */}
        {screenshot && (
          <section className="mt-8 overflow-hidden rounded-2xl border border-border bg-card shadow-lg">
            <div className="flex items-center justify-between gap-3 border-b border-border bg-secondary/50 px-4 py-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400/75" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/75" />
                  <span className="h-2.5 w-2.5 rounded-full bg-cyan-400/75" />
                </span>
                <span className="ml-1 truncate rounded-md border border-border bg-background/80 px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                  {displayHost}
                </span>
              </div>
              <Badge variant="outline" className="font-mono text-[10px] shrink-0">
                {screenshot.viewLabel}
              </Badge>
            </div>
            <Image
              src={screenshot.src}
              alt={`Tangkapan layar ${product.name}`}
              width={1280}
              height={800}
              priority
              className="block aspect-[16/10] w-full bg-zinc-950 object-cover object-top"
            />
          </section>
        )}

        {/* Features & Modules */}
        <section className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-2xl border border-border bg-card p-6">
            <h2 className="font-display text-lg font-bold text-foreground flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-cyan-500" aria-hidden="true" />
              Fitur Unggulan
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
              {product.features.map((feat) => (
                <li key={feat} className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-indigo-500 shrink-0" aria-hidden="true" />
                  <span className="leading-relaxed">{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-border bg-card p-6">
            <h2 className="font-display text-lg font-bold text-foreground flex items-center gap-2">
              <Cpu className="h-5 w-5 text-violet-500" aria-hidden="true" />
              Arsitektur Modul
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {product.modules.map((mod) => (
                <div
                  key={mod.name}
                  className="rounded-xl border border-border bg-background/60 p-4"
                >
                  <h3 className="font-display text-sm font-semibold text-foreground">{mod.name}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{mod.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing Packages */}
        <section id="paket-harga" className="mt-12">
          <ProductPackagesClient
            productId={product.id}
            productSlug={product.slug}
            productName={product.name}
            packages={product.pricingPackages}
            addons={product.addons}
            priceDisplayMode={settings.priceDisplayMode}
          />
        </section>
      </main>

      <Footer
        settings={settings}
        products={allProducts.map((p) => ({
          slug: p.slug,
          name: p.name,
          demoUrl: p.demoUrl,
          demoEnabled: p.demoEnabled,
        }))}
      />
    </div>
  );
}
