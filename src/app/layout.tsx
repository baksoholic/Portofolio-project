import type { Metadata } from "next";
import { headers } from "next/headers";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import { AppProviders } from "@/components/providers/app-providers";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Educatech — Portofolio Produk & Layanan Software | educatech.my.id",
    template: "%s | Educatech — educatech.my.id",
  },
  description:
    "Katalog sistem aplikasi siap pakai, demo interaktif terisolasi, layanan instalasi server, dan kustomisasi perangkat lunak oleh educatech.my.id.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://educatech.my.id"),
};

// Dark-first FOUC prevention script (defaults to dark per brand direction)
const themeInitScript = `
(function(){
  try {
    var saved = localStorage.getItem('educatech-theme');
    var theme = (saved === 'light' || saved === 'dark') ? saved : 'dark';
    var root = document.documentElement;
    root.classList.remove('dark', 'light');
    root.classList.add(theme);
    var meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute('content', theme);
  } catch (e) {
    document.documentElement.classList.add('dark');
  }
})();
`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const nonce = (await headers()).get("x-nonce") || undefined;

  return (
    <html lang="id" className="dark" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="dark light" />
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased selection:bg-indigo-500/30 selection:text-indigo-200">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
