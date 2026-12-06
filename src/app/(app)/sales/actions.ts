"use server";

import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type CreateSaleState = { error: string | null };

const PRODUCT_TYPES = ["exchange", "new", "refill", "accessory"];

// Only these database messages are shown to the user; anything else is generic.
const SAFE_PREFIXES = [
  "Not enough stock",
  "Amount tendered",
  "Product not found",
  "Charge not found",
  "Sale has no items",
  "Sale type does not match",
  "Returned cylinder",
  "Invalid",
  "Not allowed",
];

type RawItem = {
  productId?: unknown;
  chargeId?: unknown;
  saleType?: unknown;
  quantity?: unknown;
  amount?: unknown;
  returnedProductId?: unknown;
};

export async function createSale(
  _prev: CreateSaleState,
  formData: FormData,
): Promise<CreateSaleState> {
  await requireRole(["owner", "cashier"]);

  let payload: { items?: RawItem[]; amountTendered?: unknown; note?: unknown };
  try {
    payload = JSON.parse(String(formData.get("payload") ?? ""));
  } catch {
    return { error: "Invalid sale data. Please try again." };
  }

  const items = payload.items;
  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    return { error: "Add at least one item to the sale." };
  }

  const clean: Record<string, unknown>[] = [];
  for (const it of items) {
    if (it.saleType === "charge") {
      const amount = Number(it.amount);
      if (
        typeof it.chargeId !== "string" ||
        !Number.isFinite(amount) ||
        amount < 0 ||
        amount > 100000
      ) {
        return { error: "One of the extra charges is invalid." };
      }
      clean.push({ charge_id: it.chargeId, sale_type: "charge", quantity: 1, amount });
      continue;
    }

    if (
      typeof it.productId !== "string" ||
      typeof it.saleType !== "string" ||
      !PRODUCT_TYPES.includes(it.saleType) ||
      typeof it.quantity !== "number" ||
      !Number.isInteger(it.quantity) ||
      it.quantity < 1 ||
      it.quantity > 999
    ) {
      return { error: "One of the items is invalid." };
    }

    if (it.saleType === "exchange") {
      if (typeof it.returnedProductId !== "string" || !it.returnedProductId) {
        return { error: "Choose the empty cylinder received for each exchange." };
      }
    }

    clean.push({
      product_id: it.productId,
      sale_type: it.saleType,
      quantity: it.quantity,
      returned_product_id: it.saleType === "exchange" ? it.returnedProductId : null,
    });
  }

  const tendered = Number(payload.amountTendered);
  if (!Number.isFinite(tendered) || tendered < 0) {
    return { error: "Enter a valid cash amount." };
  }

  const note =
    typeof payload.note === "string" && payload.note.trim()
      ? payload.note.trim().slice(0, 200)
      : null;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_sale", {
    p_items: clean,
    p_amount_tendered: tendered,
    p_note: note,
  });

  if (error) {
    const msg = error.message ?? "";
    const safe = SAFE_PREFIXES.some((p) => msg.startsWith(p));
    return {
      error: safe ? msg : "Could not save the sale. Please try again.",
    };
  }

  redirect(`/sales/${data}`);
}