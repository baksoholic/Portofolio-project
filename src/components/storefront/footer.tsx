import Link from "next/link";
import { Github, Globe, Layers, Mail, MessageCircle } from "lucide-react";
import { buildWhatsappLink, DEMO_PROJECTS } from "@/lib/utils";
import type { PublicSiteSetting } from "@/lib/queries";
import { FooterDemoLink } from "./footer-demo-link";

export function Footer({
  settings,
  products,
}: {
  settings: PublicSiteSetting;
  products?: Array<{ slug: string; name: string; demoUrl: string; demoEnabled: boolean }>;
}) {
  const waHref = buildWhatsappLink(
    settings.whatsappNumber,
    `Halo ${settings.brandName}, saya tertarik berkonsultasi mengenai sistem aplikasi & jasa instalasi di ${settings.domain}.`
  );

  return (
    <footer className="border-t border-border bg-card/50">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500 text-white">
                <Layers className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-display text-lg font-bold text-foreground">
                {settings.brandName}
                <span className="text-indigo-500">.</span>
              </span>
            </Link>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
              {settings.tagline}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a
                href={`mailto:${settings.contactEmail}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-indigo-500/50"
              >
                <Mail className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
                {settings.contactEmail}
              </a>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-cyan-500/50"
              >
                <MessageCircle className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                WhatsApp
              </a>
              {settings.githubUrl && (
                <a
                  href={settings.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-violet-500/50"
                >
                  <Github className="h-3.5 w-3.5 text-violet-500" aria-hidden="true" />
                  GitHub
                </a>
              )}
            </div>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-foreground">Live Demo Sandbox</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              {DEMO_PROJECTS.map((demo) => {
                const matched = products?.find((p) => p.slug === demo.slug);
                return (
                  <li key={demo.slug}>
                    <FooterDemoLink
                      slug={demo.slug}
                      label={demo.label}
                      demoUrl={matched?.demoUrl || `/demo/${demo.slug}`}
                      demoGateEnabled={settings.demoGateEnabled}
                    />
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-foreground">Platform</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li>
                <Link href="/#katalog" className="hover:text-foreground">
                  Katalog Produk
                </Link>
              </li>
              <li>
                <Link href="/#layanan" className="hover:text-foreground">
                  Paket & Harga
                </Link>
              </li>
              <li>
                <Link href="/checkout" className="hover:text-foreground">
                  Checkout
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-foreground">
                  Admin CMS
                </Link>
              </li>
              <li className="flex items-center gap-1.5 pt-2 font-mono text-xs">
                <Globe className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                {settings.domain}
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>
            &copy; {new Date().getFullYear()} {settings.brandName} ({settings.domain}). All rights reserved.
          </p>
          <p>{settings.footerNote}</p>
        </div>
      </div>
    </footer>
  );
}
