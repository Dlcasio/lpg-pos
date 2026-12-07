// Shared by server and client components. Do NOT add "use client" here.

/** A product counts as "low" when it has this many full units or fewer. */
export const LOW_STOCK = 5;

export type StockLevel = "out" | "low" | "ok";

export function stockLevel(full: number): StockLevel {
  if (full <= 0) return "out";
  if (full <= LOW_STOCK) return "low";
  return "ok";
}