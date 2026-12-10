import { createClient } from "@/lib/supabase/server";

export type RangeKey = "today" | "yesterday" | "7d" | "30d" | "90d" | "month" | "ytd" | "12m";

export const RANGES: { key: RangeKey; label: string; long: string }[] = [
  { key: "today", label: "Today", long: "Today" },
  { key: "yesterday", label: "Yesterday", long: "Yesterday" },
  { key: "7d", label: "7 days", long: "Last 7 days" },
  { key: "30d", label: "30 days", long: "Last 30 days" },
  { key: "90d", label: "90 days", long: "Last 90 days" },
  { key: "month", label: "This month", long: "This month" },
  { key: "ytd", label: "Year to date", long: "Year to date" },
  { key: "12m", label: "12 months", long: "Last 12 months" },
];

/** What the owner picked: a quick preset, or any custom from/to dates (YYYY-MM-DD). */
export type Selection = { preset: RangeKey | null; from: string; to: string };

const MAX_DAYS = 731; // custom ranges are capped at two years

export type DayRow = { key: string; total: number; count: number };
export type MonthRow = { key: string; total: number; count: number };
export type HourRow = { hour: number; total: number; count: number };

export type Report = {
  preset: RangeKey | null;
  label: string;
  startKey: string; // first day, YYYY-MM-DD
  endKey: string; // last day (today), YYYY-MM-DD
  prevStartKey: string;
  prevEndKey: string;
  granularity: "hour" | "day" | "month";
  hours: HourRow[];
  days: DayRow[];
  months: MonthRow[];
  kpi: {
    total: number;
    count: number;
    average: number;
    dailyAverage: number;
    bestDay: DayRow | null;
    busiestHour: HourRow | null;
    prevTotal: number;
    change: number | null; // fraction, e.g. 0.124 = +12.4%
  };
  topCustomers: { name: string; total: number; count: number; share: number }[];
  deposits: {
    count: number;
    amount: number;
    byProduct: { name: string; count: number; amount: number }[];
  };
  /** Utang payments received in the period (cash and GCash). Not sales. */
  utang: { count: number; amount: number };
  generatedAt: string;
};

// The store runs on Philippine time (UTC+8, no daylight saving).
const DAY = 86_400_000;
const OFFSET = 8 * 3_600_000;
const dayKey = (ms: number) => new Date(ms + OFFSET).toISOString().slice(0, 10);
const dayStart = (ms: number) => Math.floor((ms + OFFSET) / DAY) * DAY - OFFSET;
const monthStart = (ms: number, back: number) => {
  const d = new Date(ms + OFFSET);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, 1) - OFFSET;
};
const r2 = (n: number) => Math.round(n * 100) / 100;

const keyToMs = (k: string) => Date.parse(`${k}T00:00:00Z`) - OFFSET;
const validKey = (v: string | null | undefined): v is string =>
  !!v &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) &&
  dayKey(keyToMs(v)) === v;

export const todayKey = () => dayKey(Date.now());

export function resolveSelection(p: {
  range?: string | null;
  from?: string | null;
  to?: string | null;
}): Selection {
  const now = Date.now();
  const today = dayStart(now);

  if (validKey(p.from)) {
    let from = keyToMs(p.from);
    let to = validKey(p.to) ? keyToMs(p.to) : from;
    if (to < from) [from, to] = [to, from];
    from = Math.min(from, today);
    to = Math.min(to, today);
    if (to - from > MAX_DAYS * DAY) from = to - MAX_DAYS * DAY;
    return { preset: null, from: dayKey(from), to: dayKey(to) };
  }

  const preset = (RANGES.some((r) => r.key === p.range) ? p.range : "30d") as RangeKey;
  let from = today;
  let to = today;
  switch (preset) {
    case "yesterday":
      from = to = today - DAY;
      break;
    case "7d":
      from = today - 6 * DAY;
      break;
    case "30d":
      from = today - 29 * DAY;
      break;
    case "90d":
      from = today - 89 * DAY;
      break;
    case "month":
      from = monthStart(now, 0);
      break;
    case "ytd":
      from = Date.UTC(new Date(now + OFFSET).getUTCFullYear(), 0, 1) - OFFSET;
      break;
    case "12m":
      from = monthStart(now, 11);
      break;
  }
  return { preset, from: dayKey(from), to: dayKey(to) };
}

// Supabase returns at most 1,000 rows per request, so read page by page.
async function fetchAll<T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const out: T[] = [];
  const size = 1000;
  for (let from = 0; ; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < size) break;
  }
  return out;
}

type SaleRow = { created_at: string; total: number | string; customer_id: string | null };
type DepositRow = { product_name: string; amount: number | string };

export async function getReport(sel: Selection): Promise<Report> {
  const start = keyToMs(sel.from);
  const end = keyToMs(sel.to) + DAY; // exclusive
  const spanDays = Math.round((end - start) / DAY);
  const prevStart = start - (end - start);

  const supabase = await createClient();

  const [sales, depositRows, utangRows] = await Promise.all([
    fetchAll<SaleRow>((from, to) =>
      supabase
        .from("sales")
        .select("created_at, total, customer_id")
        .gte("created_at", new Date(prevStart).toISOString())
        .lt("created_at", new Date(end).toISOString())
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to),
    ),
    fetchAll<DepositRow>((from, to) =>
      supabase
        .from("cylinder_deposits")
        .select("product_name, amount")
        .eq("status", "held")
        .order("id", { ascending: true })
        .range(from, to),
    ),
    fetchAll<{ amount: number | string }>((from, to) =>
      supabase
        .from("payments")
        .select("amount")
        .is("sale_id", null)
        .in("method", ["cash", "gcash"])
        .gte("created_at", new Date(start).toISOString())
        .lt("created_at", new Date(end).toISOString())
        .order("id", { ascending: true })
        .range(from, to),
    ),
  ]);

  // Every day in the range gets a row, even with no sales.
  const days = new Map<string, DayRow>();
  for (let t = start; t < end; t += DAY) {
    const k = dayKey(t);
    days.set(k, { key: k, total: 0, count: 0 });
  }

  const hours: HourRow[] = Array.from({ length: 24 }, (_, hour) => ({ hour, total: 0, count: 0 }));
  let prevTotal = 0;
  const byCustomer = new Map<string | null, { total: number; count: number }>();
  for (const s of sales) {
    const ms = Date.parse(s.created_at);
    const amount = Number(s.total) || 0;
    if (ms < start) {
      prevTotal += amount;
      continue;
    }
    const d = days.get(dayKey(ms));
    if (!d) continue;
    d.total += amount;
    d.count += 1;
    const h = hours[new Date(ms + OFFSET).getUTCHours()];
    h.total += amount;
    h.count += 1;
    const c = byCustomer.get(s.customer_id) ?? { total: 0, count: 0 };
    c.total += amount;
    c.count += 1;
    byCustomer.set(s.customer_id, c);
  }

  const dayList = [...days.values()].map((d) => ({ ...d, total: r2(d.total) }));

  const monthMap = new Map<string, MonthRow>();
  for (const d of dayList) {
    const k = d.key.slice(0, 7);
    const m = monthMap.get(k) ?? { key: k, total: 0, count: 0 };
    m.total += d.total;
    m.count += d.count;
    monthMap.set(k, m);
  }
  const monthList = [...monthMap.values()].map((m) => ({ ...m, total: r2(m.total) }));

  const total = r2(dayList.reduce((s, d) => s + d.total, 0));
  const count = dayList.reduce((s, d) => s + d.count, 0);
  const bestDay = dayList.reduce<DayRow | null>(
    (best, d) => (d.total > 0 && (!best || d.total > best.total) ? d : best),
    null,
  );
  const hourList = hours.map((h) => ({ ...h, total: r2(h.total) }));
  const busiestHour = hourList.reduce<HourRow | null>(
    (best, h) => (h.total > 0 && (!best || h.total > best.total) ? h : best),
    null,
  );
  prevTotal = r2(prevTotal);

  // Top customers (names are looked up only for the top ten).
  const ranked = [...byCustomer.entries()]
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, 10);
  const ids = ranked.map(([id]) => id).filter((id): id is string => !!id);
  const names = new Map<string, string>();
  if (ids.length > 0) {
    const { data } = await supabase.from("customers").select("id, name").in("id", ids);
    for (const c of data ?? []) names.set(c.id, c.name);
  }
  const topCustomers = ranked.map(([id, v]) => ({
    name: id ? (names.get(id) ?? "Unknown customer") : "No customer recorded",
    total: r2(v.total),
    count: v.count,
    share: total > 0 ? v.total / total : 0,
  }));

  // Deposits: a snapshot of what is held right now, not tied to the range.
  const products = new Map<string, { count: number; amount: number }>();
  for (const d of depositRows) {
    const p = products.get(d.product_name) ?? { count: 0, amount: 0 };
    p.count += 1;
    p.amount += Number(d.amount) || 0;
    products.set(d.product_name, p);
  }

  return {
    preset: sel.preset,
    label: sel.preset
      ? RANGES.find((r) => r.key === sel.preset)!.long
      : spanDays === 1
        ? "Single day"
        : "Custom period",
    startKey: sel.from,
    endKey: sel.to,
    prevStartKey: dayKey(prevStart),
    prevEndKey: dayKey(start - DAY),
    granularity: spanDays === 1 ? "hour" : spanDays <= 92 ? "day" : "month",
    hours: hourList,
    days: dayList,
    months: monthList,
    kpi: {
      total,
      count,
      average: count > 0 ? r2(total / count) : 0,
      dailyAverage: dayList.length > 0 ? r2(total / dayList.length) : 0,
      bestDay,
      busiestHour,
      prevTotal,
      change: prevTotal > 0 ? (total - prevTotal) / prevTotal : null,
    },
    topCustomers,
    deposits: {
      count: depositRows.length,
      amount: r2(depositRows.reduce((s, d) => s + (Number(d.amount) || 0), 0)),
      byProduct: [...products.entries()]
        .map(([name, v]) => ({ name, count: v.count, amount: r2(v.amount) }))
        .sort((a, b) => b.amount - a.amount),
    },
    utang: {
      count: utangRows.length,
      amount: r2(utangRows.reduce((s, u) => s + (Number(u.amount) || 0), 0)),
    },
    generatedAt: new Date().toISOString(),
  };
}
