"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type ReturnState = { error: string | null; done: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function returnCylinders(
  _prev: ReturnState,
  formData: FormData,
): Promise<ReturnState> {
  await requireRole(["owner", "cashier"]);

  let payload: { customerId?: unknown; items?: { productId?: unknown; quantity?: unknown }[] };
  try {
    payload = JSON.parse(String(formData.get("payload") ?? ""));
  } catch {
    return { error: "Invalid data. Please try again.", done: null };
  }

  const customerId = payload.customerId;
  const items = Array.isArray(payload.items) ? payload.items : [];
  if (typeof customerId !== "string" || !UUID.test(customerId)) {
    return { error: "Choose a customer.", done: null };
  }
  if (items.length === 0 || items.length > 20) {
    return { error: "Enter how many cylinders are being returned.", done: null };
  }

  const clean: { product_id: string; quantity: number }[] = [];
  for (const it of items) {
    if (
      typeof it.productId !== "string" ||
      !UUID.test(it.productId) ||
      typeof it.quantity !== "number" ||
      !Number.isInteger(it.quantity) ||
      it.quantity < 1 ||
      it.quantity > 999
    ) {
      return { error: "One of the quantities is invalid.", done: null };
    }
    clean.push({ product_id: it.productId, quantity: it.quantity });
  }

  // One database call: either every item is saved or none are.
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("return_tanks", {
    p_customer: customerId,
    p_items: clean,
  });

  if (error) {
    const msg = error.message ?? "";
    return {
      error: msg.startsWith("Invalid quantity")
        ? "That customer has not borrowed that many of this size."
        : "Could not save the return. Please try again.",
      done: null,
    };
  }

  const total = typeof data === "number" ? data : clean.reduce((s, i) => s + i.quantity, 0);

  for (const path of ["/sales", "/sales/accounts", "/sales/return", "/dashboard", "/reports", "/reports/daily"]) {
    revalidatePath(path);
  }
  return { error: null, done: `Recorded ${total} returned ${total === 1 ? "cylinder" : "cylinders"}.` };
}