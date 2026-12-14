"use client";

import { ModalHost } from "@acciiio/ui/modal";
import { Toaster } from "@acciiio/ui/sonner";
import { TooltipProvider } from "@acciiio/ui/tooltip";
import type { ReactNode } from "react";

interface ProvidersProps {
  children: ReactNode;
}

export const Providers = ({ children }: ProvidersProps) => {
  return (
    <TooltipProvider>
      {children}
      <ModalHost />
      {/* App-wide toast defaults; each toast() call can override them (conventions 11.1). */}
      <Toaster position="top-center" />
    </TooltipProvider>
  );
};
