import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PopupLayout({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <main className={cn("folio-popup relative w-[392px] max-h-[600px] overflow-x-hidden overflow-y-auto bg-transparent text-foreground", className)}>
      {children}
    </main>
  );
}
