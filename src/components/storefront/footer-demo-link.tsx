"use client";

import * as React from "react";
import { useDemoAccess } from "@/components/providers/demo-access-provider";

export function FooterDemoLink({
  slug,
  label,
  demoUrl,
  demoGateEnabled = true,
}: {
  slug: string;
  label: string;
  demoUrl: string;
  demoGateEnabled?: boolean;
}) {
  const { openDemoModal } = useDemoAccess();
  return (
    <button
      type="button"
      onClick={() => openDemoModal({ slug, name: label, demoUrl }, demoGateEnabled)}
      className="text-left transition-colors hover:text-foreground"
    >
      {label}
    </button>
  );
}
