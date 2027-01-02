"use client";

import * as React from "react";
import { ExternalLink, Play } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useDemoAccess } from "@/components/providers/demo-access-provider";

interface OpenDemoButtonProps extends Omit<ButtonProps, "onClick"> {
  slug: string;
  name: string;
  demoUrl: string;
  demoGateEnabled?: boolean;
  label?: string;
}

export function OpenDemoButton({
  slug,
  name,
  demoUrl,
  demoGateEnabled = true,
  label = "Buka Live Demo",
  className,
  size = "xl",
  variant = "default",
  ...props
}: OpenDemoButtonProps) {
  const { openDemoModal } = useDemoAccess();
  const isInternal = demoUrl.startsWith("/");

  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      className={className}
      onClick={() => openDemoModal({ slug, name, demoUrl }, demoGateEnabled)}
      {...props}
    >
      {isInternal ? (
        <Play className="h-4 w-4" aria-hidden="true" />
      ) : (
        <ExternalLink className="h-4 w-4" aria-hidden="true" />
      )}
      {label}
    </Button>
  );
}
