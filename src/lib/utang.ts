import { createClient } from "@/lib/supabase/server";

export type Balance = {
  customerId: string;
  name: string;
  phone: string | null;
  opening: number;
  credit: number;
  paid: number;
  balance: number;
};

type BalanceDb = {
  customer_id: string;
  name: string;
  phone: string | null;
  opening: number | string;
  credit: number | string;
  paid: number | string;
  balance: number | string;
};

const r2 = (v: number) => Math.round(v * 100) / 100;

export async function getBalances(): Promise<{ rows: Balance[]; total: number }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("customer_balances");
  if (error) throw new Error(error.message);

  const rows = ((data ?? []) as BalanceDb[]).map((r) => ({
    customerId: r.customer_id,
    name: r.name,
    phone: r.phone,
    opening: r2(Number(r.opening) || 0),
    credit: r2(Number(r.credit) || 0),
    paid: r2(Number(r.paid) || 0),
    balance: r2(Number(r.balance) || 0),
  }));

  return { rows, total: r2(rows.reduce((s, r) => s + r.balance, 0)) };
}
