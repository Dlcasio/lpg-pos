import type { ReactNode } from "react";
import { body, display } from "@/lib/fonts";

// Shared dark shell for every sales page (same fonts as the deliveries pages).
// fit = on large screens the panel is exactly one screen tall (used by the new sale screen).
// If the page still scrolls a little, make both 4rem values bigger (for example 5rem).
export function SalesShell({ children, fit = false }: { children: ReactNode; fit?: boolean }) {
  return (
    <div
      className={`${body.variable} ${display.variable} ${body.className} w-full ${
        fit ? "lg:h-[calc(100svh-4rem)]" : ""
      }`}
    >
      <div
        className={`flex min-h-[calc(100svh-4rem)] w-full flex-col rounded-3xl border border-neutral-800 bg-neutral-950 p-4 text-neutral-100 sm:p-6 lg:p-8 ${
          fit ? "lg:h-full lg:min-h-0" : ""
        }`}
      >
        {children}
      </div>
    </div>
  );
}
