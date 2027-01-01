"use client";

import * as React from "react";
import anime from "animejs";
import { Compass, Rocket, Server, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const STEPS = [
  {
    num: "01",
    title: "Eksplorasi & Checkout",
    desc: "Coba seluruh 7 live demo sandbox, pilih paket lisensi, instalasi, atau kustomisasi, lalu buat invoice otomatis.",
    icon: Compass,
  },
  {
    num: "02",
    title: "Konfirmasi & Discovery",
    desc: "Setelah pembayaran atau permintaan penawaran diterima, kami jadwalkan sesi singkat untuk memetakan domain, role, dan branding.",
    icon: Wrench,
  },
  {
    num: "03",
    title: "Instalasi & Kustomisasi",
    desc: "Deployment Docker Compose dengan SSL HTTPS otomatis, setup email domain, migrasi data awal, atau pengembangan fitur tambahan.",
    icon: Server,
  },
  {
    num: "04",
    title: "UAT, Pelatihan & Go-Live",
    desc: "Uji coba bersama tim Anda, pelatihan admin singkat, serah terima dokumentasi teknis, serta dukungan pasca-launch.",
    icon: Rocket,
  },
];

export function WorkflowSection() {
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const cards = el.querySelectorAll(".workflow-step");
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          anime({
            targets: cards,
            translateY: [22, 0],
            opacity: [0, 1],
            easing: "easeOutExpo",
            duration: 700,
            delay: anime.stagger(110),
          });
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section id="alur" className="border-t border-border/60 py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="cyan" className="mb-3">
            Alur Pengerjaan Transparan
          </Badge>
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
            Dari Demo ke Server Produksi dalam 4 Langkah
          </h2>
          <p className="mt-3 text-sm text-muted-foreground sm:text-base">
            Proses terstruktur dengan estimasi jelas dan serah terima rapi tanpa ketergantungan vendor.
          </p>
        </div>

        <div
          ref={containerRef}
          className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.num}
                className="workflow-step relative rounded-2xl border border-border bg-card p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-500/25 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-2xl font-bold text-border dark:text-zinc-700">
                    {step.num}
                  </span>
                </div>
                <h3 className="mt-5 font-display text-lg font-semibold text-foreground">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {step.desc}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
