"use client";

import { ModalHost } from "@acciiio/ui/modal";
import { Toaster } from "@acciiio/ui/toast";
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
      <Toaster position="top-center" />
    </TooltipProvider>
  );
};
