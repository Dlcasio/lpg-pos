import { createClient } from "@/lib/supabase/server";

const DAY = 86_400_000;
export const SIZES = [2.7, 11, 22, 50] as const;

export type TxRow = {
  key: string;
  name: string;
  qty: Record<string, number>;
  brandNew: string;
  accessories: string;
  cash: number;
  gcash: number;
  ar: number;
  arPayment: number;
  bc: string;
  rc: string;
  notes: string;
};

export type InvRow = {
  label: string;
  filled: boolean;
  beginning: number;
  sales: number;
  brandNew: number;
  borrowed: number;
  returned: number;
  purchases: number;
  refill: number;
  adjust: number;
  ending: number;
};

export type CashEntry = { id: string; kind: string; amount: number; note: string | null };

export type DailyReport = {
  day: string;
  rows: TxRow[];
  totals: { qty: Record<string, number>; cash: number; gcash: number; ar: number; arPayment: number };
  cylinders: InvRow[];
  accessories: InvRow[];
  cash: {
    previous: number;
    cashSales: number;
    arPayment: number;
    capital: number;
    expenses: number;
    deposits: number;
    purchases: number;
    charcoal: number;
    total: number;
  };
  entries: CashEntry[];
  generatedAt: string;
};

type SaleDb = {
  id: string;
  customer_id: string | null;
  credit_amount: number | string | null;
  sale_items: { product_id: string | null; product_name: string; sale_type: string; quantity: number }[];
};
type PayDb = { sale_id: string | null; customer_id: string | null; method: string; amount: number | string };
type LoanDb = { sale_id: string | null; customer_id: string | null; size_kg: number | string; quantity: number };
type ProdDb = { id: string; name: string; kind: string; size_kg: number | string | null; brand: string | null };
type InvDb = {
  product_id: string;
  product_name: string;
  kind: string;
  size_kg: number | string | null;
  brand: string | null;
  beg_full: number;
  beg_empty: number;
  qty_sales: number;
  brand_new: number;
  borrowed: number;
  returned: number;
  rcv_full: number;
  rcv_empty: number;
  refill_full: number;
  refill_empty: number;
  adj_full: number;
  adj_empty: number;
  end_full: number;
  end_empty: number;
};

const n = (v: unknown) => Number(v) || 0;
const r2 = (v: number) => Math.round(v * 100) / 100;
const sizeLabel = (v: unknown) => String(Number(v));

export async function getDailyReport(day: string): Promise<DailyReport> {
  const start = Date.parse(`${day}T00:00:00+08:00`); // Philippine day
  const from = new Date(start).toISOString();
  const to = new Date(start + DAY).toISOString();
  const supabase = await createClient();

  const [salesQ, paysQ, loansQ, entriesQ, prodsQ, invQ, prevQ] = await Promise.all([
    supabase
      .from("sales")
      .select("id, customer_id, credit_amount, sale_items(product_id, product_name, sale_type, quantity)")
      .gte("created_at", from)
      .lt("created_at", to)
      .order("created_at", { ascending: true })
      .limit(1000),
    supabase
      .from("payments")
      .select("sale_id, customer_id, method, amount")
      .gte("created_at", from)
      .lt("created_at", to)
      .limit(1000),
    supabase
      .from("tank_loans")
      .select("sale_id, customer_id, size_kg, quantity")
      .eq("is_opening", false)
      .gte("created_at", from)
      .lt("created_at", to)
      .limit(1000),
    supabase
      .from("cash_entries")
      .select("id, kind, amount, note")
      .eq("entry_date", day)
      .order("created_at", { ascending: true }),
    supabase.from("products").select("id, name, kind, size_kg, brand"),
    supabase.rpc("daily_inventory", { p_day: day }),
    supabase.rpc("cash_balance_before", { p_day: day }),
  ]);
  for (const q of [salesQ, paysQ, loansQ, entriesQ, prodsQ, invQ, prevQ]) {
    if (q.error) throw new Error(q.error.message);
  }

  const sales = (salesQ.data ?? []) as SaleDb[];
  const pays = (paysQ.data ?? []) as PayDb[];
  const loans = (loansQ.data ?? []) as LoanDb[];
  const prods = (prodsQ.data ?? []) as ProdDb[];
  const inv = (invQ.data ?? []) as InvDb[];
  const entries = (
    (entriesQ.data ?? []) as { id: string; kind: string; amount: number | string; note: string | null }[]
  ).map((e) => ({ ...e, amount: n(e.amount) }));

  // Customer names
  const ids = new Set<string>();
  for (const s of sales) if (s.customer_id) ids.add(s.customer_id);
  for (const p of pays) if (p.customer_id) ids.add(p.customer_id);
  for (const l of loans) if (l.customer_id) ids.add(l.customer_id);
  const people = new Map<string, { name: string; walkIn: boolean }>();
  const idList = [...ids];
  for (let i = 0; i < idList.length; i += 100) {
    const { data, error } = await supabase
      .from("customers")
      .select("id, name, is_walk_in")
      .in("id", idList.slice(i, i + 100));
    if (error) throw new Error(error.message);
    for (const c of data ?? []) people.set(c.id, { name: c.name, walkIn: !!c.is_walk_in });
  }
  const who = (cid: string | null) => {
    const c = cid ? people.get(cid) : undefined;
    return !c || c.walkIn ? "C" : c.name.toUpperCase();
  };

  const prodById = new Map(prods.map((p) => [p.id, p]));
  const blank = (key: string, name: string): TxRow => ({
    key,
    name,
    qty: {},
    brandNew: "",
    accessories: "",
    cash: 0,
    gcash: 0,
    ar: 0,
    arPayment: 0,
    bc: "",
    rc: "",
    notes: "",
  });

  // One row per sale
  const rows: TxRow[] = [];
  for (const s of sales) {
    const row = blank(s.id, who(s.customer_id));
    const newParts: string[] = [];
    const accParts: string[] = [];
    for (const it of s.sale_items ?? []) {
      const p = it.product_id ? prodById.get(it.product_id) : undefined;
      if (it.sale_type === "accessory") {
        accParts.push(`${it.quantity} ${it.product_name}`);
      } else if (["exchange", "new", "refill"].includes(it.sale_type) && p?.size_kg != null) {
        const sz = sizeLabel(p.size_kg);
        row.qty[sz] = (row.qty[sz] ?? 0) + it.quantity;
        if (it.sale_type === "new") {
          newParts.push(`${it.quantity > 1 ? `${it.quantity}× ` : ""}${sz} ${p.brand ?? ""}`.trim());
        }
      }
    }
    row.brandNew = newParts.join(", ");
    row.accessories = accParts.join(", ");
    row.ar = n(s.credit_amount);
    const notes: string[] = [];
    for (const p of pays) {
      if (p.sale_id !== s.id) continue;
      if (p.method === "cash") row.cash += n(p.amount);
      else if (p.method === "gcash") row.gcash += n(p.amount);
      else notes.push(`${p.method} ${n(p.amount).toFixed(2)}`);
    }
    row.bc = loans
      .filter((l) => l.sale_id === s.id && l.quantity > 0)
      .map((l) => `${l.quantity}(${sizeLabel(l.size_kg)})`)
      .join(", ");
    row.notes = notes.join(", ");
    rows.push(row);
  }

  // Rows for A/R payments and returned tanks (not tied to a sale)
  const extra = new Map<string, TxRow>();
  const extraRow = (cid: string | null) => {
    const key = cid ?? "none";
    let r = extra.get(key);
    if (!r) {
      r = blank(`ev-${key}`, who(cid));
      extra.set(key, r);
    }
    return r;
  };
  for (const p of pays) {
    if (p.sale_id) continue;
    const r = extraRow(p.customer_id);
    if (p.method === "cash") r.arPayment += n(p.amount);
    else if (p.method === "gcash") r.gcash += n(p.amount);
    else r.notes = [r.notes, `${p.method} A/R ${n(p.amount).toFixed(2)}`].filter(Boolean).join(", ");
  }
  for (const l of loans) {
    if (l.sale_id || l.quantity >= 0) continue;
    const r = extraRow(l.customer_id);
    r.rc = [r.rc, `${-l.quantity}(${sizeLabel(l.size_kg)})`].filter(Boolean).join(", ");
  }
  rows.push(...extra.values());

  // Totals
  const totals = { qty: {} as Record<string, number>, cash: 0, gcash: 0, ar: 0, arPayment: 0 };
  for (const r of rows) {
    for (const [k, v] of Object.entries(r.qty)) totals.qty[k] = (totals.qty[k] ?? 0) + v;
    totals.cash += r.cash;
    totals.gcash += r.gcash;
    totals.ar += r.ar;
    totals.arPayment += r.arPayment;
  }
  totals.cash = r2(totals.cash);
  totals.gcash = r2(totals.gcash);
  totals.ar = r2(totals.ar);
  totals.arPayment = r2(totals.arPayment);

  // Inventory: one filled + one empty row per cylinder size
  const cylinders: InvRow[] = [];
  const cyl = inv.filter((i) => i.kind === "cylinder");
  for (const size of SIZES) {
    const items = cyl.filter((i) => Number(i.size_kg) === size);
    if (items.length === 0) continue;
    const sum = (f: (i: InvDb) => number) => items.reduce((s, i) => s + n(f(i)), 0);
    cylinders.push({
      label: `${size} KG (FILLED)`,
      filled: true,
      beginning: sum((i) => i.beg_full),
      sales: sum((i) => i.qty_sales),
      brandNew: 0,
      borrowed: 0,
      returned: 0,
      purchases: sum((i) => i.rcv_full),
      refill: sum((i) => i.refill_full),
      adjust: sum((i) => i.adj_full),
      ending: sum((i) => i.end_full),
    });
    cylinders.push({
      label: `${size} KG (EMPTY)`,
      filled: false,
      beginning: sum((i) => i.beg_empty),
      sales: sum((i) => i.qty_sales),
      brandNew: sum((i) => i.brand_new),
      borrowed: sum((i) => i.borrowed),
      returned: sum((i) => i.returned),
      purchases: sum((i) => i.rcv_empty),
      refill: sum((i) => i.refill_empty),
      adjust: sum((i) => i.adj_empty),
      ending: sum((i) => i.end_empty),
    });
  }

  const accessories: InvRow[] = inv
    .filter((i) => i.kind === "accessory")
    .map((i) => ({
      label: i.product_name.toUpperCase(),
      filled: false,
      beginning: n(i.beg_full),
      sales: n(i.qty_sales),
      brandNew: 0,
      borrowed: 0,
      returned: 0,
      purchases: n(i.rcv_full),
      refill: 0,
      adjust: n(i.adj_full),
      ending: n(i.end_full),
    }));

  // Peso summary
  const sumKind = (k: string) => r2(entries.filter((e) => e.kind === k).reduce((s, e) => s + e.amount, 0));
  const cashSales = r2(pays.filter((p) => p.method === "cash" && p.sale_id).reduce((s, p) => s + n(p.amount), 0));
  const arPayment = r2(pays.filter((p) => p.method === "cash" && !p.sale_id).reduce((s, p) => s + n(p.amount), 0));
  const previous = r2(n(prevQ.data));
  const capital = sumKind("capital");
  const expenses = sumKind("expense");
  const deposits = sumKind("deposit");
  const purchases = sumKind("purchase");
  const charcoal = sumKind("charcoal");

  return {
    day,
    rows,
    totals,
    cylinders,
    accessories,
    entries,
    cash: {
      previous,
      cashSales,
      arPayment,
      capital,
      expenses,
      deposits,
      purchases,
      charcoal,
      total: r2(previous + cashSales + arPayment + capital - expenses - deposits - purchases - charcoal),
    },
    generatedAt: new Date().toISOString(),
  };
}
