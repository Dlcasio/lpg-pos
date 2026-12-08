"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type AccountState = { error: string | null; ok: boolean };

const SAFE = ["Invalid", "Not allowed", "Product not found"];
const text = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim().slice(0, 60);

async function run(roles: ("owner" | "cashier")[], fn: string, args: Record<string, unknown>): Promise<AccountState> {
  await requireRole(roles);
  const supabase = await createClient();
  const { error } = await supabase.rpc(fn, args);
  if (error) {
    const safe = SAFE.some((p) => error.message.startsWith(p));
    return { ok: false, error: safe ? error.message : "Could not save. Please check the details." };
  }
  revalidatePath("/sales/accounts");
  revalidatePath("/sales/report");
  return { ok: true, error: null };
}

export async function receivePayment(_p: AccountState, fd: FormData) {
  return run(["owner", "cashier"], "receive_payment", {
    p_customer: text(fd, "customer"),
    p_method: text(fd, "method"),
    p_amount: Number(text(fd, "amount")),
    p_reference: text(fd, "reference") || null,
    p_cheque_no: text(fd, "cheque_no") || null,
    p_bank: text(fd, "bank") || null,
    p_cheque_date: text(fd, "cheque_date") || null,
  });
}

export async function returnTank(_p: AccountState, fd: FormData) {
  return run(["owner", "cashier"], "return_tank", {
    p_customer: text(fd, "customer"),
    p_product: text(fd, "product"),
    p_quantity: Math.trunc(Number(text(fd, "quantity"))),
  });
}

export async function addOpening(_p: AccountState, fd: FormData) {
  return run(["owner"], "add_opening_balance", {
    p_customer: text(fd, "customer"),
    p_amount: Number(text(fd, "amount") || 0),
    p_product: text(fd, "product") || null,
    p_quantity: Math.trunc(Number(text(fd, "quantity") || 0)),
  });
}

export async function setCheque(_p: AccountState, fd: FormData) {
  return run(["owner"], "set_cheque_status", {
    p_payment: text(fd, "payment"),
    p_status: text(fd, "status"),
  });
}
