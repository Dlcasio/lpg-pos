"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error: string | null };

const idSchema = z.uuid();

function str(formData: FormData, key: string) {
  return String(formData.get(key) ?? "");
}

// Keeps digits (and a leading +). "0917-123 4567" becomes "09171234567".
function cleanPhone(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const plus = trimmed.startsWith("+") ? "+" : "";
  return plus + trimmed.replace(/\D/g, "");
}

const customerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Please enter a name.")
    .max(80, "Name is too long (80 characters max)."),
  phone: z
    .string()
    .nullable()
    .refine((v) => v === null || /^\+?\d{5,19}$/.test(v), "Enter a valid phone number."),
  address: z.string().trim().max(300, "Address is too long (300 characters max)."),
  notes: z.string().trim().max(500, "Notes are too long (500 characters max)."),
});

function parseCustomer(formData: FormData) {
  return customerSchema.safeParse({
    name: str(formData, "name"),
    phone: cleanPhone(str(formData, "phone")),
    address: str(formData, "address"),
    notes: str(formData, "notes"),
  });
}

const orNull = (s: string) => (s === "" ? null : s);
const escapeLike = (s: string) => s.replace(/[\\%_]/g, "\\$&");

// ---------------------------------------------------------------
export async function createCustomer(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireRole(["owner", "cashier"]);

  const parsed = parseCustomer(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, phone, address, notes } = parsed.data;

  const supabase = await createClient();

  // Same name + same phone = almost certainly the same person.
  if (phone) {
    const { data: dup } = await supabase
      .from("customers")
      .select("id, name")
      .eq("phone", phone)
      .ilike("name", escapeLike(name))
      .limit(1);
    if (dup && dup.length > 0) {
      return { error: `${dup[0].name} is already saved with this phone number.` };
    }
  }

  // store_id fills itself from the logged-in user (database default).
  const { data, error } = await supabase
    .from("customers")
    .insert({ name, phone, address: orNull(address), notes: orNull(notes) })
    .select("id")
    .single();

  if (error || !data) {
    return { error: "Couldn't save the customer. Please try again." };
  }

  revalidatePath("/customers");
  redirect(`/customers/${data.id}`);
}

// ---------------------------------------------------------------
export async function updateCustomer(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireRole(["owner", "cashier"]);

  const id = idSchema.safeParse(str(formData, "id"));
  if (!id.success) return { error: "Customer not found." };

  const parsed = parseCustomer(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, phone, address, notes } = parsed.data;

  const supabase = await createClient();

  if (phone) {
    const { data: dup } = await supabase
      .from("customers")
      .select("id, name")
      .eq("phone", phone)
      .ilike("name", escapeLike(name))
      .neq("id", id.data)
      .limit(1);
    if (dup && dup.length > 0) {
      return { error: `${dup[0].name} is already saved with this phone number.` };
    }
  }

  const { data, error } = await supabase
    .from("customers")
    .update({ name, phone, address: orNull(address), notes: orNull(notes) })
    .eq("id", id.data)
    .select("id");

  if (error) return { error: "Couldn't save the changes. Please try again." };
  if (!data || data.length === 0) {
    return { error: "Customer not found, or it can't be edited." };
  }

  revalidatePath("/customers");
  redirect(`/customers/${id.data}`);
}

// ---------------------------------------------------------------
export async function setCustomerActive(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireRole(["owner", "cashier"]);

  const id = idSchema.safeParse(str(formData, "id"));
  if (!id.success) return { error: "Customer not found." };
  const active = str(formData, "active") === "true";

  const supabase = await createClient();

  // A customer who still holds cylinders (deposits owed) can't be turned off.
  if (!active) {
    const { count } = await supabase
      .from("cylinder_deposits")
      .select("id", { count: "exact", head: true })
      .eq("customer_id", id.data)
      .eq("status", "held");
    if (count && count > 0) {
      return {
        error: `This customer still holds ${count} ${count === 1 ? "cylinder" : "cylinders"}. Return them before turning the customer off.`,
      };
    }
  }

  const { data, error } = await supabase
    .from("customers")
    .update({ is_active: active })
    .eq("id", id.data)
    .select("id");

  if (error || !data || data.length === 0) {
    return { error: "Couldn't update the customer. Please try again." };
  }

  revalidatePath("/customers");
  redirect(`/customers/${id.data}`);
}
