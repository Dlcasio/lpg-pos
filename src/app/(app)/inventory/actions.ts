"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type StockState = { error: string | null; done?: number };

const KINDS = ["restock", "receive", "correction"];

// Only these database messages are shown to the user; anything else is generic.
const SAFE_PREFIXES = [
  "Not enough",
  "Product not found",
  "Reason is required",
  "Invalid",
  "Not allowed",
];

export async function adjustStock(
  _prev: StockState,
  formData: FormData,
): Promise<StockState> {
  await requireRole(["owner"]);

  const productId = String(formData.get("productId") ?? "");
  const kind = String(formData.get("kind") ?? "");
  const fullDelta = Number(formData.get("fullDelta"));
  const emptyDelta = Number(formData.get("emptyDelta"));
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 200);

  if (!productId || !KINDS.includes(kind)) {
    return { error: "Invalid stock change. Please try again." };
  }
  if (!Number.isInteger(fullDelta) || !Number.isInteger(emptyDelta)) {
    return { error: "Enter whole numbers only." };
  }
  if (fullDelta === 0 && emptyDelta === 0) {
    return { error: "Enter a quantity to change." };
  }
  if (kind === "correction" && !reason) {
    return { error: "Add a reason for the correction." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("adjust_stock", {
    p_product_id: productId,
    p_kind: kind,
    p_full_delta: fullDelta,
    p_empty_delta: emptyDelta,
    p_reason: reason || null,
  });

  if (error) {
    const msg = error.message ?? "";
    const safe = SAFE_PREFIXES.some((p) => msg.startsWith(p));
    return { error: safe ? msg : "Could not update stock. Please try again." };
  }

  revalidatePath("/inventory");
  revalidatePath("/sales/new");
  return { error: null, done: Date.now() };
}