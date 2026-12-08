"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type EntryState = { error: string | null };

const schema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  kind: z.enum(["starting_balance", "capital", "expense", "deposit", "purchase", "charcoal"]),
  amount: z.coerce.number().min(0).max(100_000_000),
  note: z.string().trim().max(200),
});

export async function addCashEntry(_prev: EntryState, formData: FormData): Promise<EntryState> {
  await requireRole(["owner"]);

  const parsed = schema.safeParse({
    date: formData.get("date"),
    kind: formData.get("kind"),
    amount: formData.get("amount"),
    note: String(formData.get("note") ?? ""),
  });
  if (!parsed.success) return { error: "Please check the type and amount." };

  const { date, kind, amount, note } = parsed.data;
  if (kind !== "starting_balance" && amount <= 0) {
    return { error: "Amount must be greater than zero." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("cash_entries").insert({
    entry_date: date,
    kind,
    amount: Math.round(amount * 100) / 100,
    note: note || null,
  });
  if (error) return { error: "Couldn't save the entry. Please try again." };

  revalidatePath("/reports/daily");
  return { error: null };
}

export async function deleteCashEntry(formData: FormData) {
  await requireRole(["owner"]);
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return;

  const supabase = await createClient();
  await supabase.from("cash_entries").delete().eq("id", id.data);
  revalidatePath("/reports/daily");
}