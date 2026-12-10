"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type PayUtangResult = { ok: true } | { ok: false; error: string };

/**
 * Records a payment against a credit (utang) sale.
 * We only INSERT into sale_payments. The database trigger then updates
 * sales.amount_paid and sales.payment_status (partial -> paid).
 */
export async function payUtang(
  saleId: string,
  amount: number,
  note?: string,
): Promise<PayUtangResult> {
  // Adjust the roles to match what your app uses (I only saw "owner").
  await requireRole(["owner"]);

  if (!saleId) return { ok: false, error: "Missing sale." };
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: "Enter an amount greater than 0." };
  }

  const supabase = await createClient();

  // Read the current balance so we can reject overpayment.
  const { data: sale, error: saleErr } = await supabase
    .from("sales")
    .select("total, amount_paid")
    .eq("id", saleId)
    .single();
  if (saleErr || !sale) return { ok: false, error: "Sale not found." };

  const balance = Number(sale.total) - Number(sale.amount_paid);
  if (balance <= 0) return { ok: false, error: "This sale is already fully paid." };
  if (amount > balance + 0.001) {
    return { ok: false, error: `Amount is higher than the balance (₱${balance.toFixed(2)}).` };
  }

  // Who received the money (shown later in the payment history).
  const { data: auth } = await supabase.auth.getUser();

  const { error } = await supabase.from("sale_payments").insert({
    sale_id: saleId,
    amount,
    received_by: auth.user?.id ?? null,
    note: note?.trim() || null,
  });
  if (error) return { ok: false, error: error.message };

  // Refresh every page that shows sales or totals.
  revalidatePath("/sales");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
  return { ok: true };
}