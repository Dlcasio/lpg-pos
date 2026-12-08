import { createClient } from "@/lib/supabase/server";

export type ReportRow = {
  key: string;
  name: string;
  at: string;
  sizes: Record<string, number>;
  brandNew: Record<string, number>;
  accessories: string[];
  cash: number;
  gcash: number;
  cheque: number;
  ar: number;
  arPayment: number;
  arPaymentBy: string;
  borrowed: Record<string, number>;
  returned: Record<string, number>;
};

export const MONEY = ["cash", "gcash", "cheque", "ar", "arPayment"] as const;

export function reportDate(raw: unknown): string {
  if (typeof raw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw) && !Number.isNaN(Date.parse(raw))) {
    return raw;
  }
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());
}

/** "1(11)" style, as on the paper sheet */
export const tanks = (r: Record<string, number>) =>
  Object.entries(r)
    .map(([size, q]) => `${q}(${size})`)
    .join(", ");

const add = (r: Record<string, number>, k: string, n: number) => {
  r[k] = (r[k] ?? 0) + n;
};

const blank = (key: string, name: string, at: string): ReportRow => ({
  key, name, at,
  sizes: {}, brandNew: {}, accessories: [],
  cash: 0, gcash: 0, cheque: 0, ar: 0, arPayment: 0, arPaymentBy: "",
  borrowed: {}, returned: {},
});

type Name = { name: string } | null;
type Sale = {
  id: string;
  total: number;
  credit_amount: number;
  payment_method: string;
  created_at: string;
  customers: Name;
  sale_items: { product_id: string | null; product_name: string; sale_type: string; quantity: number }[];
  payments: { method: "cash" | "gcash" | "cheque"; amount: number }[];
};

export async function getDailyReport(date: string) {
  const supabase = await createClient();
  const from = new Date(`${date}T00:00:00+08:00`);
  const to = new Date(from.getTime() + 86_400_000);
  const [a, b] = [from.toISOString(), to.toISOString()];

  const [salesRes, arRes, loanRes, prodRes] = await Promise.all([
    supabase
      .from("sales")
      .select(
        "id, total, credit_amount, payment_method, created_at, customers(name), sale_items(product_id, product_name, sale_type, quantity), payments(method, amount)",
      )
      .gte("created_at", a)
      .lt("created_at", b),
    supabase
      .from("payments")
      .select("id, method, amount, created_at, customers(name)")
      .is("sale_id", null)
      .gte("created_at", a)
      .lt("created_at", b),
    supabase
      .from("tank_loans")
      .select("id, sale_id, size_kg, quantity, created_at, customers(name)")
      .eq("is_opening", false)
      .gte("created_at", a)
      .lt("created_at", b),
    supabase.from("products").select("id, size_kg"),
  ]);

  const failed = salesRes.error || arRes.error || loanRes.error || prodRes.error;
  if (failed) throw new Error(failed.message);

  const sizeOf = new Map(
    (prodRes.data ?? []).map((p) => [p.id, p.size_kg === null ? null : String(Number(p.size_kg))]),
  );
  const rows = new Map<string, ReportRow>();

  for (const s of (salesRes.data ?? []) as unknown as Sale[]) {
    const row = blank(s.id, s.customers?.name ?? "C", s.created_at);
    for (const i of s.sale_items) {
      if (i.sale_type === "charge") continue;
      const size = i.product_id ? sizeOf.get(i.product_id) : null;
      if (i.sale_type === "accessory" || !size) {
        row.accessories.push(`${i.quantity} ${i.product_name}`);
      } else {
        add(i.sale_type === "new" ? row.brandNew : row.sizes, size, i.quantity);
      }
    }
    if (s.payments.length) {
      for (const p of s.payments) row[p.method] += Number(p.amount);
    } else {
      // Older sales and deliveries have no payment records.
      const paid = Number(s.total) - Number(s.credit_amount);
      row[s.payment_method === "gcash" ? "gcash" : "cash"] += paid;
    }
    row.ar = Number(s.credit_amount);
    rows.set(s.id, row);
  }

  for (const p of arRes.data ?? []) {
    const row = blank(p.id, (p.customers as unknown as Name)?.name ?? "C", p.created_at);
    row.arPayment = Number(p.amount);
    row.arPaymentBy = p.method;
    rows.set(p.id, row);
  }

  for (const l of loanRes.data ?? []) {
    let row = l.sale_id ? rows.get(l.sale_id) : undefined;
    if (!row) {
      row = blank(l.id, (l.customers as unknown as Name)?.name ?? "C", l.created_at);
      rows.set(l.id, row);
    }
    const q = Number(l.quantity);
    add(q > 0 ? row.borrowed : row.returned, String(Number(l.size_kg)), Math.abs(q));
  }

  const list = [...rows.values()].sort((x, y) => x.at.localeCompare(y.at));

  const sizes = new Set(["2.7", "11", "22", "50"]);
  list.forEach((r) => Object.keys(r.sizes).forEach((s) => sizes.add(s)));
  const sizeList = [...sizes].sort((x, y) => Number(x) - Number(y));

  const totals = blank("total", "TOTAL", "");
  for (const r of list) {
    for (const k of MONEY) totals[k] = Math.round((totals[k] + r[k]) * 100) / 100;
    for (const k of ["sizes", "brandNew", "borrowed", "returned"] as const) {
      Object.entries(r[k]).forEach(([s, q]) => add(totals[k], s, q));
    }
  }

  return { date, sizes: sizeList, rows: list, totals };
}

export type DailyReport = Awaited<ReturnType<typeof getDailyReport>>;

/** Same columns for screen, print and Excel. */
export function reportTable(r: DailyReport) {
  const header = [
    "Customer", ...r.sizes.map((s) => `${s}kg`), "B.New (kg)", "Accessories",
    "Cash", "GCash", "Cheque", "A/R", "A/R Payment", "Paid by", "B.C (kg)", "R.C (kg)",
  ];
  const line = (x: ReportRow): (string | number)[] => [
    x.name,
    ...r.sizes.map((s) => x.sizes[s] ?? ""),
    tanks(x.brandNew),
    x.accessories.join(", "),
    ...MONEY.map((k) => x[k] || ""),
    x.arPaymentBy,
    tanks(x.borrowed),
    tanks(x.returned),
  ];
  return { header, body: r.rows.map(line), total: line(r.totals) };
}
