"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { DemoAccessModal, type DemoTarget } from "@/components/storefront/demo-access-modal";

interface DemoAccessContextValue {
  openDemoModal: (target: DemoTarget, gateEnabled?: boolean) => void;
}

const DemoAccessContext = React.createContext<DemoAccessContextValue | undefined>(undefined);

export function DemoAccessProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [target, setTarget] = React.useState<DemoTarget | null>(null);

  const openDemoModal = React.useCallback(
    (nextTarget: DemoTarget, gateEnabled = true) => {
      if (!gateEnabled) {
        if (nextTarget.demoUrl.startsWith("/")) {
          router.push(nextTarget.demoUrl);
        } else {
          window.open(nextTarget.demoUrl, "_blank", "noopener,noreferrer");
        }
        return;
      }
      setTarget(nextTarget);
      setOpen(true);
    },
    [router]
  );

  return (
    <DemoAccessContext.Provider value={{ openDemoModal }}>
      {children}
      <DemoAccessModal open={open} onOpenChange={setOpen} target={target} />
    </DemoAccessContext.Provider>
  );
}

export function useDemoAccess() {
  const ctx = React.useContext(DemoAccessContext);
  if (!ctx) throw new Error("useDemoAccess must be used within DemoAccessProvider");
  return ctx;
}
