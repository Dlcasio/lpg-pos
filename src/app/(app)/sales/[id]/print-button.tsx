"use client";

import { Printer } from "lucide-react";

export function PrintButton({ saleId }: { saleId: string }) {
  function print() {
    document.getElementById("gp-print-frame")?.remove();
    const frame = document.createElement("iframe");
    frame.id = "gp-print-frame";
    frame.title = "Receipt";
    frame.setAttribute("aria-hidden", "true");
    // Off-screen but real size so every browser prints it.
    frame.style.cssText =
      "position:fixed;left:-10000px;top:0;width:400px;height:700px;border:0";
    frame.src = `/receipt/${saleId}?print=1`;
    document.body.appendChild(frame);
  }

  return (
    <button
      type="button"
      onClick={print}
      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-orange-600 px-3 text-sm font-medium text-white transition hover:bg-orange-700 active:scale-[0.98]"
    >
      <Printer className="size-4" aria-hidden="true" />
      Print receipt
    </button>
  );
}