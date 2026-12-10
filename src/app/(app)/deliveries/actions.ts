"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error: string | null };

const GENERIC = "Something went wrong. Please try again.";

// Messages raised on purpose by our database functions use code P0001.
// Anything else is hidden behind a generic message.
function friendly(error: { code?: string; message: string }) {
  return error.code === "P0001" ? error.message : GENERIC;
}

function str(formData: FormData, key: string) {
  return String(formData.get(key) ?? "");
}

function cleanPhone(raw: string): string | null {
  const t = raw.trim();
  if (!t) return null;
  return (t.startsWith("+") ? "+" : "") + t.replace(/\D/g, "");
}

const money = (message: string) =>
  z.preprocess(
    (v) => {
      if (typeof v !== "string") return v;
      const t = v.replace(/,/g, "").trim();
      return t === "" ? NaN : Number(t);
    },
    z.number({ error: message }).min(0, message).max(1_000_000, message),
  );

const idSchema = z.uuid("Delivery not found.");

// ---------------------------------------------------------------
// New delivery
// ---------------------------------------------------------------
const itemSchema = z.object({
  sale_type: z.enum(["exchange", "new", "refill", "accessory", "charge"]),
  product_id: z.uuid().optional(),
  charge_id: z.uuid().optional(),
  quantity: z.number().int().min(1).max(1000).optional(),
  amount: z.number().min(0).max(100000).optional(),
});

const createSchema = z.object({
  customer_id: z.uuid("Please choose a customer."),
  address: z
    .string()
    .trim()
    .min(1, "Enter the delivery address.")
    .max(300, "The address is too long (300 characters max)."),
  phone: z
    .string()
    .nullable()
    .refine((v) => v === null || /^\+?\d{5,19}$/.test(v), "Enter a valid phone number."),
  note: z.string().trim().max(500, "The note is too long (500 characters max)."),
  items: z.array(itemSchema).min(1, "Add at least one item.").max(50, "Too many items."),
  rider_name: z.string().trim().max(60, "The rider name is too long (60 characters max)."),
  mode: z.enum(["send", "later"]),
});

export async function createDeliveryOrder(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireRole(["owner", "cashier"]);

  let items: unknown;
  try {
    items = JSON.parse(str(formData, "payload"));
  } catch {
    return { error: "Add at least one item." };
  }

  const parsed = createSchema.safeParse({
    customer_id: str(formData, "customer_id"),
    address: str(formData, "address"),
    phone: cleanPhone(str(formData, "phone")),
    note: str(formData, "note"),
    items,
    rider_name: str(formData, "rider_name"),
    mode: str(formData, "mode"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  if (v.mode === "send" && !v.rider_name) {
    return { error: "Type the rider's name to send it out, or save it for later." };
  }

  // Only send what the database function needs. Prices always come
  // from the database, never from the browser (except fee amounts).
  const rpcItems: Record<string, unknown>[] = [];
  for (const i of v.items) {
    if (i.sale_type === "charge") {
      if (!i.charge_id || i.amount === undefined) return { error: "Invalid fee." };
      rpcItems.push({ sale_type: "charge", charge_id: i.charge_id, amount: i.amount });
    } else {
      if (!i.product_id || !i.quantity) return { error: "Invalid item." };
      rpcItems.push({ sale_type: i.sale_type, product_id: i.product_id, quantity: i.quantity });
    }
  }

  const supabase = await createClient();
  const { data: orderId, error } = await supabase.rpc("create_delivery_order", {
    p_customer: v.customer_id,
    p_address: v.address,
    p_phone: v.phone,
    p_note: v.note === "" ? null : v.note,
    p_items: rpcItems,
  });
  if (error || !orderId) return { error: error ? friendly(error) : GENERIC };

  revalidatePath("/deliveries");

  if (v.mode === "send") {
    let failed = true;
    const { data: riderId, error: riderError } = await supabase.rpc("get_or_create_rider", {
      p_name: v.rider_name,
    });
    if (!riderError && riderId) {
      const { error: sendError } = await supabase.rpc("dispatch_delivery_order", {
        p_order: orderId,
        p_rider: riderId,
      });
      failed = !!sendError;
    }
    // The order is saved either way. If sending failed (for example not
    // enough stock) the detail page explains and lets the user retry.
    redirect(failed ? `/deliveries/${orderId}?sent=0` : `/deliveries/${orderId}`);
  }

  redirect(`/deliveries/${orderId}`);
}

// ---------------------------------------------------------------
// Send out with a rider
// ---------------------------------------------------------------
export async function dispatchDelivery(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireRole(["owner", "cashier"]);

  const id = idSchema.safeParse(str(formData, "id"));
  const rider = z.uuid("Choose a rider.").safeParse(str(formData, "rider_id"));
  if (!id.success) return { error: id.error.issues[0].message };
  if (!rider.success) return { error: rider.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("dispatch_delivery_order", {
    p_order: id.data,
    p_rider: rider.data,
  });
  if (error) return { error: friendly(error) };

  revalidatePath("/deliveries");
  redirect(`/deliveries/${id.data}`);
}

// ---------------------------------------------------------------
// Rider delivered and collected the cash
// ---------------------------------------------------------------
export async function markDelivered(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireRole(["owner", "cashier", "rider"]);

  const id = idSchema.safeParse(str(formData, "id"));
  const cash = money("Enter the cash collected.").safeParse(str(formData, "cash"));
  if (!id.success) return { error: id.error.issues[0].message };
  if (!cash.success) return { error: cash.error.issues[0].message };

  // Empties the customer did not hand over. Fields are named borrowed_<line_no>.
  const borrowed: { line_no: number; quantity: number }[] = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("borrowed_")) continue;
    const lineNo = Number(key.slice("borrowed_".length));
    const qty = Number(String(value).trim() || 0);
    if (
      !Number.isInteger(lineNo) ||
      lineNo < 1 ||
      lineNo > 100 ||
      !Number.isInteger(qty) ||
      qty < 0 ||
      qty > 1000
    ) {
      return { error: "Enter a whole number for the empties not received." };
    }
    if (qty > 0) borrowed.push({ line_no: lineNo, quantity: qty });
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_delivery_delivered", {
    p_order: id.data,
    p_cash_collected: cash.data,
    p_borrowed: borrowed,
  });
  if (error) return { error: friendly(error) };

  revalidatePath("/deliveries");
  redirect("/deliveries");
}

// ---------------------------------------------------------------
// Owner confirms the cash was handed over
// ---------------------------------------------------------------
export async function confirmPayment(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireRole(["owner"]);

  const id = idSchema.safeParse(str(formData, "id"));
  const amount = money("Enter the amount you received.").safeParse(str(formData, "amount"));
  if (!id.success) return { error: id.error.issues[0].message };
  if (!amount.success) return { error: amount.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("confirm_delivery_payment", {
    p_order: id.data,
    p_amount_received: amount.data,
  });
  if (error) return { error: friendly(error) };

  revalidatePath("/deliveries");
  revalidatePath("/sales");
  revalidatePath("/customers");
  redirect("/deliveries");
}

// ---------------------------------------------------------------
// Cancel
// ---------------------------------------------------------------
export async function cancelDelivery(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireRole(["owner", "cashier"]);

  const id = idSchema.safeParse(str(formData, "id"));
  const reason = z
    .string()
    .trim()
    .min(3, "Please give a reason.")
    .max(300, "The reason is too long (300 characters max).")
    .safeParse(str(formData, "reason"));
  if (!id.success) return { error: id.error.issues[0].message };
  if (!reason.success) return { error: reason.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_delivery_order", {
    p_order: id.data,
    p_reason: reason.data,
  });
  if (error) return { error: friendly(error) };

  revalidatePath("/deliveries");
  redirect("/deliveries");
}