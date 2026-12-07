import type { ReactNode } from "react";
import { Sora } from "next/font/google";

const sora = Sora({ subsets: ["latin"], display: "swap" });

export default function InventoryLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className={`${sora.className} min-h-[calc(100vh-6rem)] rounded-3xl bg-neutral-950 p-4 text-neutral-100 sm:p-6`}
    >
      {children}
    </div>
  );
}