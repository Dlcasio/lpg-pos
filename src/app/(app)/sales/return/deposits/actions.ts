"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type RefundState = { error: string | null; done: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_PREFIXES = ["Deposit", "Invalid refund", "Not allowed"];

export async function refundDeposit(
  _prev: RefundState,
  formData: FormData,
): Promise<RefundState> {
  await requireRole(["owner", "cashier"]);

  const id = String(formData.get("depositId") ?? "");
  const refund = Number(formData.get("refund"));
  if (!UUID.test(id)) return { error: "Invalid deposit.", done: null };
  if (!Number.isFinite(refund) || refund < 0 || refund > 1000000) {
    return { error: "Enter a valid refund amount.", done: null };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("refund_deposit", {
    p_deposit: id,
    p_refund: refund,
  });

  if (error) {
    const msg = error.message ?? "";
    return {
      error: SAFE_PREFIXES.some((p) => msg.startsWith(p))
        ? msg
        : "Could not save the refund. Please try again.",
      done: null,
    };
  }

  for (const path of [
    "/sales",
    "/sales/return",
    "/sales/return/deposits",
    "/sales/accounts",
    "/dashboard",
    "/reports",
    "/reports/daily",
  ]) {
    revalidatePath(path);
  }
  return { error: null, done: "Deposit refunded." };
}