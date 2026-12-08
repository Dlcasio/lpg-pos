"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type CreateSaleState = { error: string | null };

const PRODUCT_TYPES = ["exchange", "new", "refill", "accessory"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

type RawCustomer = {
  id?: unknown;
  name?: unknown;
  phone?: unknown;
  address?: unknown;
};

const clean = (v: unknown, max: number) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

function cleanPhone(raw: string): string | null {
  const t = raw.trim();
  if (!t) return null;
  return (t.startsWith("+") ? "+" : "") + t.replace(/\D/g, "");
}

// Finds or saves the customer and returns their id.
async function saveCustomer(
  storeId: string,
  raw: RawCustomer,
): Promise<{ id: string } | { error: string }> {
  if (typeof raw.id === "string" && raw.id) {
    return UUID.test(raw.id) ? { id: raw.id } : { error: "Invalid customer." };
  }

  const name = clean(raw.name, 80);
  const address = clean(raw.address, 300);
  const phoneRaw = clean(raw.phone, 20);

  if (!name) return { error: "Enter the customer's name." };

  const phone = cleanPhone(phoneRaw);
  if (phoneRaw && (!phone || !/^\+?\d{5,19}$/.test(phone))) {
    return { error: "Enter a valid phone number." };
  }

  const supabase = await createClient();

  // Same phone (or same name when there is no phone) = same customer,
  // so one person's utang is not split across duplicates.
  const lookup = supabase.from("customers").select("id").eq("is_walk_in", false).eq("is_active", true);
  const { data: existing } = await (
    phone ? lookup.eq("phone", phone) : lookup.ilike("name", name.replace(/[\\%_]/g, "\\$&"))
  )
    .limit(1)
    .maybeSingle();
  if (existing) return { id: String(existing.id) };

  const { data, error } = await supabase
    .from("customers")
    .insert({
      store_id: storeId,
      name,
      phone,
      address: address || null,
      is_active: true,
      is_walk_in: false,
    })
    .select("id")
    .single();

  if (error || !data) {
    console.error("save customer error:", error);
    return { error: "Could not save the customer. Please try again." };
  }

  revalidatePath("/customers");
  revalidatePath("/deliveries/new");
  return { id: String(data.id) };
}

export async function createSale(
  _prev: CreateSaleState,
  formData: FormData,
): Promise<CreateSaleState> {
  const ctx = await requireRole(["owner", "cashier"]);

  let payload: {
    items?: RawItem[];
    amountTendered?: unknown;
    gcash?: { amount?: unknown; reference?: unknown };
    cheque?: { amount?: unknown; chequeNo?: unknown; bank?: unknown; date?: unknown };
    allowCredit?: unknown;
    borrowed?: { productId?: unknown; quantity?: unknown }[];
    note?: unknown;
    customer?: unknown;
  };
  try {
    payload = JSON.parse(String(formData.get("payload") ?? ""));
  } catch {
    return { error: "Invalid sale data. Please try again." };
  }

  const items = payload.items;
  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    return { error: "Add at least one item to the sale." };
  }

  const clean2: Record<string, unknown>[] = [];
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
      clean2.push({ charge_id: it.chargeId, sale_type: "charge", quantity: 1, amount });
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

    clean2.push({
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

  const payments: Record<string, unknown>[] = [];
  const gcash = Number(payload.gcash?.amount ?? 0);
  const cheque = Number(payload.cheque?.amount ?? 0);
  if (![gcash, cheque].every((n) => Number.isFinite(n) && n >= 0)) {
    return { error: "Enter a valid payment amount." };
  }
  if (gcash > 0) {
    payments.push({ method: "gcash", amount: gcash, reference: clean(payload.gcash?.reference, 60) });
  }
  if (cheque > 0) {
    payments.push({
      method: "cheque",
      amount: cheque,
      cheque_no: clean(payload.cheque?.chequeNo, 40),
      bank: clean(payload.cheque?.bank, 60),
      cheque_date: clean(payload.cheque?.date, 10),
    });
  }

  const borrowed = (Array.isArray(payload.borrowed) ? payload.borrowed : []).map((b) => ({
    product_id: b.productId,
    quantity: b.quantity,
  }));

  // Customer details. Needed for utang, cheques and borrowed tanks.
  let customerId: string | null = null;
  const rawCustomer = payload.customer;
  if (rawCustomer && typeof rawCustomer === "object") {
    const saved = await saveCustomer(ctx.profile.storeId, rawCustomer as RawCustomer);
    if ("error" in saved) return { error: saved.error };
    customerId = saved.id;
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_sale_with_payments", {
    p_items: clean2,
    p_payments: payments,
    p_cash_tendered: tendered,
    p_customer: customerId,
    p_allow_credit: payload.allowCredit === true,
    p_borrowed: borrowed,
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
