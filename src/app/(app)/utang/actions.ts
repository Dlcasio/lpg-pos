"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type PayState = { error: string | null; ok?: boolean };

const schema = z.object({
  customer: z.uuid(),
  amount: z.coerce.number().positive().max(10_000_000),
  method: z.enum(["cash", "gcash"]),
  reference: z.string().trim().max(100),
});

export async function receivePayment(_prev: PayState, formData: FormData): Promise<PayState> {
  await requireRole(["owner", "cashier"]);

  const parsed = schema.safeParse({
    customer: formData.get("customer"),
    amount: formData.get("amount"),
    method: formData.get("method"),
    reference: String(formData.get("reference") ?? ""),
  });
  if (!parsed.success) return { error: "Enter a valid amount." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("utang_receive_payment", {
    p_customer: parsed.data.customer,
    p_amount: parsed.data.amount,
    p_method: parsed.data.method,
    p_reference: parsed.data.reference || null,
  });

  if (error) {
    return {
      error: error.message.includes("more than the balance")
        ? "That's more than the balance owed."
        : "Couldn't save the payment. Please try again.",
    };
  }

  revalidatePath("/utang");
  revalidatePath("/reports/daily");
  return { error: null, ok: true };
}
