import { createClient } from "@/lib/supabase/server";
import type { SaleType } from "@/lib/sales";

export type SaleItem = {
  id: string;
  product_name: string;
  sale_type: SaleType;
  quantity: number;
  unit_price: number;
  deposit_amount: number;
  line_total: number;
};

export type SaleFull = {
  id: string;
  sale_no: number;
  cashier_name: string | null;
  total: number;
  amount_tendered: number;
  change_given: number;
  note: string | null;
  created_at: string;
  sale_items: SaleItem[];
  payment_method: string;
  credit_amount: number;
  customers: { name: string } | null;
  payments: {
    id: string;
    method: "cash" | "gcash" | "cheque";
    amount: number;
    reference: string | null;
    cheque_no: string | null;
    bank: string | null;
    cheque_status: "pending" | "cleared" | "bounced" | null;
  }[];
  tank_loans: { id: string; size_kg: number; quantity: number }[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getSale(id: string): Promise<SaleFull | null> {
  if (!UUID.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("sales")
    .select(
      "id, sale_no, cashier_name, total, amount_tendered, change_given, note, created_at, sale_items(id, product_name, sale_type, quantity, unit_price, deposit_amount, line_total), payment_method, credit_amount, customers(name), payments(id, method, amount, reference, cheque_no, bank, cheque_status), tank_loans(id, size_kg, quantity)",
    )
    .eq("id", id)
    .maybeSingle();
  return (data as unknown as SaleFull | null) ?? null;
}
