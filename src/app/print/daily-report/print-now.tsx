"use client";

export function PrintNow() {
  return (
    <button type="button" onClick={() => window.print()}
      className="rounded border border-black px-3 py-1 text-sm print:hidden">
      Print / Save as PDF
    </button>
  );
}
