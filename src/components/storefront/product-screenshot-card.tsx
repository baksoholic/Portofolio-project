"use client";

import * as React from "react";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import type { DemoScreenshotView } from "@/lib/screenshots";
import { cn } from "@/lib/utils";

interface ProductScreenshotCardProps {
  productName: string;
  views: DemoScreenshotView[];
}

export function ProductScreenshotCard({
  productName,
  views,
}: ProductScreenshotCardProps) {
  const [viewIdx, setViewIdx] = React.useState(0);
  const current = views[viewIdx] ?? views[0];

  if (!current) return null;

  return (
    <section className="mt-8 overflow-hidden rounded-2xl border border-border bg-card shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/50 px-4 py-2.5">
        <span className="text-xs font-semibold text-foreground">
          Pratinjau Antarmuka
        </span>
        {views.length > 1 ? (
          <div
            role="tablist"
            aria-label={`Tampilan modul ${productName}`}
            className="inline-flex items-center rounded-lg border border-border bg-background/80 p-0.5"
          >
            {views.map((v, idx) => {
              const selected = idx === viewIdx;
              return (
                <button
                  key={v.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setViewIdx(idx)}
                  className={cn(
                    "whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors",
                    selected
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {v.label}
                </button>
              );
            })}
          </div>
        ) : (
          <Badge variant="outline" className="font-mono text-[10px] shrink-0">
            {current.label}
          </Badge>
        )}
      </div>

      <Image
        key={current.src}
        src={current.src}
        alt={`Tangkapan layar ${productName} (${current.label})`}
        width={1280}
        height={800}
        priority
        className="block aspect-[16/10] w-full bg-zinc-950 object-cover object-top"
      />
      <p className="border-t border-border bg-background/60 px-4 py-2.5 text-xs text-muted-foreground sm:text-sm">
        {current.caption}
      </p>
    </section>
  );
}
