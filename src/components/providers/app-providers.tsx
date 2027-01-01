"use client";

import * as React from "react";
import { MotionConfig } from "motion/react";
import { Toaster } from "sonner";
import { ThemeProvider, useTheme } from "./theme-provider";
import { CartProvider } from "./cart-provider";

function ThemedToaster() {
  const { theme } = useTheme();
  return <Toaster theme={theme} richColors position="bottom-right" closeButton />;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <CartProvider>
          {children}
          <ThemedToaster />
        </CartProvider>
      </MotionConfig>
    </ThemeProvider>
  );
}
