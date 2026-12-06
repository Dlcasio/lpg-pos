import Link from "next/link";

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { streamed } from "@/components/streamed";
import { CountUp } from "@/components/dashboard/count-up";
import { Card, d } from "@/components/dashboard/widgets";
import { SALE_TYPE_LABEL, type SaleType } from "@/lib/sales";
import { formatShort, peso2, saleNo } from "@/lib/format";
import { Banknote, Calculator, Package, Plus, Receipt, Search, Settings2 } from "lucide-react";
type Item = { product_name: string; quantity: number; sale_type: SaleType };
type SaleRow = {
  id: string;
  sale_no: number;
  cashier_name: string | null;
  total: number;
  created_at: string;
  sale_items: Item[];
};
type TodayRow = {
  total: number;
  sale_items: { quantity: number; sale_type: SaleType }[];
};

const RANGES = [
  { key: "today", label: "Today" },
  { key: "7d", label: "Last 7 days" },
  { key: "30d", label: "Last 30 days" },
  { key: "all", label: "All time" },
] as const;
type RangeKey = (typeof RANGES)[number]["key"];

const DAY = 86_400_000;
const LIMIT = 100;

function summarize(items: Item[]) {
  if (!items?.length) return { text: "—", type: "" };
  const main = items.filter((i) => i.sale_type !== "charge");
  const f = main[0] ?? items[0];
  const text =
    `${f.quantity} × ${f.product_name}` +
    (items.length > 1 ? ` +${items.length - 1} more` : "");
  const types = new Set((main.length ? main : items).map((i) => i.sale_type));
  const type = types.size === 1 ? SALE_TYPE_LABEL[f.sale_type] : "Mixed";
  return { text, type };
}

const TONES = {
  orange: "bg-orange-50 text-orange-600",
  sky: "bg-sky-50 text-sky-600",
  emerald: "bg-emerald-50 text-emerald-600",
  violet: "bg-violet-50 text-violet-600",
} as const;

function StatTile({
  label,
  icon: Icon,
  tone,
  hint,
  delay,
  children,
}: {
  label: string;
  icon: LucideIcon;
  tone: keyof typeof TONES;
  hint: string;
  delay: number;
  children: ReactNode;
}) {
  return (
    <div
      className="gp-fade-up rounded-2xl border border-neutral-200 bg-white p-5 transition duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-neutral-900/5"
      style={d(delay)}
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-neutral-500">{label}</p>
        <div className={`flex size-9 items-center justify-center rounded-lg ${TONES[tone]}`}>
          <Icon className="size-4" aria-hidden="true" />
        </div>
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight text-neutral-900">
        {children}
      </p>
      <p className="mt-1 text-xs text-neutral-400">{hint}</p>
    </div>
  );
}

export default streamed(async function SalesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const ctx = await requireRole(["owner", "cashier"]);
  const sp = await searchParams;

  const rawRange = typeof sp.range === "string" ? sp.range : "today";
  const range: RangeKey = RANGES.some((r) => r.key === rawRange)
    ? (rawRange as RangeKey)
    : "today";
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 60);

  const now = new Date();
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
  }).format(now);
  const todayStart = new Date(`${todayStr}T00:00:00+08:00`);
  const rangeStart =
    range === "today"
      ? todayStart
      : range === "7d"
        ? new Date(todayStart.getTime() - 6 * DAY)
        : range === "30d"
          ? new Date(todayStart.getTime() - 29 * DAY)
          : null;

  const supabase = await createClient();

  let listQuery = supabase
    .from("sales")
    .select(
      "id, sale_no, cashier_name, total, created_at, sale_items(product_name, quantity, sale_type)",
    )
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  if (rangeStart) listQuery = listQuery.gte("created_at", rangeStart.toISOString());
  if (q) {
    listQuery = /^#?\d+$/.test(q)
      ? listQuery.eq("sale_no", Number(q.replace("#", "")))
      : listQuery.ilike("cashier_name", `%${q}%`);
  }

  const todayQuery = supabase
    .from("sales")
    .select("total, sale_items(quantity, sale_type)")
    .gte("created_at", todayStart.toISOString());

  const [listRes, todayRes] = await Promise.all([listQuery, todayQuery]);

  const rows = (listRes.data ?? []) as SaleRow[];
  const today = (todayRes.data ?? []) as TodayRow[];

  const todayTotal = today.reduce((s, r) => s + Number(r.total), 0);
  const todayCount = today.length;
  const cylinders = today.reduce(
    (s, r) =>
      s +
      (r.sale_items ?? [])
      .filter((i) => ["exchange", "new", "refill"].includes(i.sale_type))
        .reduce((a, i) => a + i.quantity, 0),
    0,
  );
  const avg = todayCount ? todayTotal / todayCount : 0;

  const href = (key: string) =>
    `/sales?range=${key}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
  const filtered = q !== "" || range !== "all";

  return (
    <div className="mx-auto max-w-6xl pb-10">
      {/* Header */}
      <div className="flex items-center gap-2">
          {ctx.profile.role === "owner" && (
            <Link
              href="/sales/catalog"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:border-neutral-300 hover:bg-neutral-50"
            >
              <Settings2 className="size-4" aria-hidden="true" />
              Catalog
            </Link>
          )}
          <Link
            href="/sales/new"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 text-sm font-medium text-white shadow-sm shadow-orange-600/20 transition hover:bg-orange-700 active:scale-[0.98]"
          >
            <Plus className="size-4" aria-hidden="true" />
            New sale
          </Link>
        </div>

      {/* Today summary */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Today's sales" icon={Banknote} tone="orange" hint="Cash collected" delay={60}>
          <CountUp value={todayTotal} prefix="₱" />
        </StatTile>
        <StatTile label="Transactions" icon={Receipt} tone="sky" hint="Sales made today" delay={120}>
          <CountUp value={todayCount} />
        </StatTile>
        <StatTile label="Cylinders sold" icon={Package} tone="emerald" hint="Exchange, new and refill" delay={180}>
          <CountUp value={cylinders} />
        </StatTile>
        <StatTile label="Average sale" icon={Calculator} tone="violet" hint="Per transaction today" delay={240}>
          <CountUp value={avg} prefix="₱" />
        </StatTile>
      </div>

      {/* Filters */}
      <div
        className="gp-fade-up mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        style={d(300)}
      >
        <nav aria-label="Date range" className="inline-flex w-fit flex-wrap gap-1 rounded-xl bg-neutral-100 p-1">
          {RANGES.map((r) => (
            <Link
              key={r.key}
              href={href(r.key)}
              aria-current={range === r.key ? "page" : undefined}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                range === r.key
                  ? "bg-white text-neutral-900 shadow-sm"
                  : "text-neutral-500 hover:text-neutral-800"
              }`}
            >
              {r.label}
            </Link>
          ))}
        </nav>
        <form action="/sales" className="relative w-full sm:w-72">
          <input type="hidden" name="range" value={range} />
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-400"
            aria-hidden="true"
          />
          <input
            name="q"
            defaultValue={q}
            placeholder="Search sale # or cashier"
            aria-label="Search sales"
            className="h-10 w-full rounded-xl border border-neutral-200 bg-white pl-9 pr-3 text-sm outline-none transition placeholder:text-neutral-400 focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
          />
        </form>
      </div>

      {/* List */}
      <Card
        className="mt-4"
        title="Transactions"
        subtitle={
          rows.length === LIMIT
            ? `Showing the latest ${LIMIT}`
            : `${rows.length} ${rows.length === 1 ? "sale" : "sales"}`
        }
        delay={360}
      >
        {listRes.error ? (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            Couldn&apos;t load sales. Please refresh the page.
          </p>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center py-14 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-orange-50 text-orange-600">
              <Receipt className="size-5" aria-hidden="true" />
            </div>
            <p className="mt-4 text-sm font-medium text-neutral-900">
              {filtered ? "No sales match these filters" : "No sales yet"}
            </p>
            <p className="mt-1 text-sm text-neutral-500">
              {filtered
                ? "Try a different date range or search."
                : "Your first sale will show up here."}
            </p>
            <Link
              href="/sales/new"
              className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-orange-600 px-4 text-sm font-medium text-white transition hover:bg-orange-700"
            >
              <Plus className="size-4" aria-hidden="true" />
              New sale
            </Link>
          </div>
        ) : (
          <div className="-mx-2">
            <div className="hidden grid-cols-[6.5rem_1fr_9rem_7rem] gap-3 px-3 pb-2 text-xs font-medium uppercase tracking-wide text-neutral-400 sm:grid">
              <span>Sale</span>
              <span>Items</span>
              <span>Cashier</span>
              <span className="text-right">Total</span>
            </div>
            <ul className="divide-y divide-neutral-100">
              {rows.map((s, i) => {
                const sum = summarize(s.sale_items);
                return (
                  <li key={s.id} className="gp-fade-up" style={d(Math.min(i, 10) * 40)}>
                    <Link
                      href={`/sales/${s.id}`}
                      className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-neutral-50 sm:grid-cols-[6.5rem_1fr_9rem_7rem]"
                    >
                      <div>
                        <p className="font-mono text-sm font-medium text-neutral-900">
                          {saleNo(s.sale_no)}
                        </p>
                        <p className="text-xs text-neutral-400">{formatShort(s.created_at)}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm text-neutral-800">{sum.text}</p>
                        {sum.type && <p className="text-xs text-neutral-400">{sum.type}</p>}
                      </div>
                      <p className="hidden truncate text-sm text-neutral-600 sm:block">
                        {s.cashier_name ?? "—"}
                      </p>
                      <p className="text-right text-sm font-semibold tabular-nums text-neutral-900">
                        {peso2.format(Number(s.total))}
                      </p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </Card>
    </div>
  );
});