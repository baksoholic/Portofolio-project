"use client";

import * as React from "react";
import Link from "next/link";
import anime from "animejs";
import { motion } from "motion/react";
import { ArrowRight, Play, ShieldCheck, Sparkles, Terminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { HeroStat } from "@/lib/queries";

interface HeroSectionProps {
  domain: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  stats: HeroStat[];
}

export function HeroSection({
  domain,
  tagline,
  heroTitle,
  heroSubtitle,
  stats,
}: HeroSectionProps) {
  const svgRef = React.useRef<SVGSVGElement>(null);
  const counterContainerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      // Ensure final visible state immediately for reduced-motion users
      counterContainerRef.current?.querySelectorAll<HTMLElement>("[data-target]").forEach((el) => {
        el.textContent = el.dataset.target || "0";
      });
      return;
    }

    // Anime.js SVG path drawing choreography
    const pathAnim = anime({
      targets: svgRef.current?.querySelectorAll("path.network-line"),
      strokeDashoffset: [anime.setDashoffset, 0],
      easing: "easeInOutSine",
      duration: 2200,
      delay: anime.stagger(180),
      direction: "alternate",
      loop: true,
    });

    const nodeAnim = anime({
      targets: svgRef.current?.querySelectorAll("circle.network-node"),
      scale: [0.85, 1.25],
      opacity: [0.35, 0.95],
      easing: "easeInOutQuad",
      duration: 1800,
      delay: anime.stagger(220),
      direction: "alternate",
      loop: true,
    });

    // Anime.js animated number counters
    const counterTargets = Array.from(
      counterContainerRef.current?.querySelectorAll<HTMLElement>("[data-target]") || []
    );
    const counterAnims = counterTargets.map((el) => {
      const target = Number(el.dataset.target || 0);
      const state = { val: 0 };
      return anime({
        targets: state,
        val: target,
        round: 1,
        easing: "easeOutExpo",
        duration: 1500,
        update: () => {
          el.textContent = String(state.val);
        },
      });
    });

    return () => {
      pathAnim.pause();
      nodeAnim.pause();
      counterAnims.forEach((a) => a.pause());
    };
  }, [stats]);

  const titleWords = heroTitle.split(" ");
  const accentStart = Math.max(0, titleWords.length - 3);
  const firstPart = titleWords.slice(0, accentStart).join(" ");
  const accentPart = titleWords.slice(accentStart).join(" ");

  return (
    <section className="relative overflow-hidden border-b border-border/60">
      {/* Background Subtle Grid + Radial Aurora */}
      <div className="absolute inset-0 bg-grid-pattern opacity-70 pointer-events-none" aria-hidden="true" />
      <div
        className="pointer-events-none absolute -top-40 left-1/2 h-[540px] w-[960px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-indigo-500/20 via-violet-500/15 to-cyan-500/15 blur-3xl"
        aria-hidden="true"
      />

      {/* Anime.js Interactive Network SVG Choreography */}
      <svg
        ref={svgRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-45 dark:opacity-55"
        viewBox="0 0 1200 600"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <defs>
          <linearGradient id="heroGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6366F1" stopOpacity="0.65" />
            <stop offset="50%" stopColor="#8B5CF6" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.6" />
          </linearGradient>
        </defs>
        <path
          className="network-line"
          d="M-40 160 C 200 120, 340 280, 620 200 S 980 80, 1240 190"
          stroke="url(#heroGrad1)"
          strokeWidth="1.5"
        />
        <path
          className="network-line"
          d="M-20 340 C 240 260, 420 450, 720 320 S 1040 240, 1260 360"
          stroke="url(#heroGrad1)"
          strokeWidth="1.2"
        />
        <path
          className="network-line"
          d="M120 40 C 220 200, 460 140, 560 300 S 840 500, 1080 440"
          stroke="url(#heroGrad1)"
          strokeWidth="1"
          strokeOpacity="0.7"
        />
        <circle className="network-node" cx="240" cy="186" r="4" fill="#6366F1" />
        <circle className="network-node" cx="620" cy="200" r="5" fill="#8B5CF6" />
        <circle className="network-node" cx="980" cy="135" r="4" fill="#06B6D4" />
        <circle className="network-node" cx="420" cy="368" r="3.5" fill="#06B6D4" />
        <circle className="network-node" cx="720" cy="320" r="4.5" fill="#6366F1" />
        <circle className="network-node" cx="1040" cy="296" r="3.5" fill="#8B5CF6" />
      </svg>

      <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-14 sm:px-6 sm:pb-24 sm:pt-20 lg:px-8">
        <div className="mx-auto max-w-4xl text-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="mb-6 flex flex-wrap items-center justify-center gap-2"
          >
            <Badge variant="default" className="px-3 py-1">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {domain}
            </Badge>
            <Badge variant="cyan" className="px-3 py-1">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              7 Live Demo Sandbox Terisolasi
            </Badge>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl lg:leading-[1.1]"
          >
            {firstPart}{" "}
            <span className="text-brand-gradient">{accentPart}</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.16 }}
            className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg"
          >
            {heroSubtitle}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.24 }}
            className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row"
          >
            <Button size="xl" asChild className="w-full sm:w-auto">
              <Link href="#katalog">
                <Play className="h-4 w-4" aria-hidden="true" />
                Coba 7 Live Demo
              </Link>
            </Button>
            <Button size="xl" variant="outline" asChild className="w-full sm:w-auto">
              <Link href="#layanan">
                Lihat Paket & Layanan
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.34 }}
            className="mt-6 inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-4 py-1.5 font-mono text-xs text-muted-foreground backdrop-blur"
          >
            <Terminal className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
            <span>{tagline}</span>
          </motion.div>
        </div>

        {/* Animated Counters Bento Strip */}
        <div
          ref={counterContainerRef}
          className="mx-auto mt-14 grid max-w-5xl grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
        >
          {stats.map((stat, idx) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.25 + idx * 0.06 }}
              className="bento-card rounded-2xl p-5 text-left"
            >
              <div className="flex items-baseline gap-0.5 font-mono text-2xl font-bold text-foreground sm:text-3xl">
                <span data-target={stat.value}>{stat.value}</span>
                <span className="text-indigo-500 dark:text-cyan-400">{stat.suffix}</span>
              </div>
              <p className="mt-1.5 text-sm font-medium text-foreground">{stat.label}</p>
              {stat.note && (
                <p className="mt-0.5 text-xs text-muted-foreground">{stat.note}</p>
              )}
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
