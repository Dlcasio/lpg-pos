import Link from "next/link";

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { streamed } from "@/components/streamed";
import { CountUp } from "@/components/dashboard/count-up";
import { d } from "@/components/dashboard/widgets";
import { SalesShell } from "@/components/sales/sales-shell";
import { SALE_TYPE_LABEL, type SaleType } from "@/lib/sales";
import { formatShort, peso2, saleNo } from "@/lib/format";
import {
  Banknote,
  ChevronLeft,
  ChevronRight,
  Package,
  Plus,
  Receipt,
  Search,
  RotateCcw,
  Settings2,
  Wallet,
  HandCoins,
} from "lucide-react";
type Item = { product_name: string; quantity: number; sale_type: SaleType };
type SaleRow = {
  id: string;
  sale_no: number;
  cashier_name: string | null;
  total: number;
  created_at: string;
  sale_items: Item[];
  payment_method: string;
  credit_amount: number;
  customers: { name: string; phone: string | null; address: string | null } | null;
};

const PAID: Record<string, string> = {
  cash: "Cash", gcash: "GCash", cheque: "Cheque", credit: "Utang", split: "Split",
};
type Summary = {
  sale_count: number;
  total_amount: number;
  sales_amount: number;
  deposit_amount: number;
  cylinders_sold: number;
};

const HEADING = "[font-family:var(--font-display)]";

const RANGES = [
  { key: "today", label: "Today" },
  { key: "7d", label: "Last 7 days" },
  { key: "30d", label: "Last 30 days" },
  { key: "all", label: "All time" },
] as const;
type RangeKey = (typeof RANGES)[number]["key"];

const DAY = 86_400_000;
const PAGE_SIZE = 25;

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
  orange: "bg-orange-500/10 text-orange-400",
  sky: "bg-sky-500/10 text-sky-400",
  emerald: "bg-emerald-500/10 text-emerald-400",
  violet: "bg-violet-500/10 text-violet-400",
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
      className="gp-fade-up rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 transition duration-300 hover:-translate-y-0.5 hover:border-neutral-700 hover:bg-neutral-900"
      style={d(delay)}
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-neutral-400">{label}</p>
        <div className={`flex size-10 items-center justify-center rounded-xl ${TONES[tone]}`}>
          <Icon className="size-5" aria-hidden="true" />
        </div>
      </div>
      <p className={`${HEADING} mt-4 text-3xl font-semibold tracking-tight text-white`}>
        {children}
      </p>
      <p className="mt-1 truncate text-xs text-neutral-500">{hint}</p>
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

  // ---- Read and clean the URL options ------------------------------
  const rawRange = typeof sp.range === "string" ? sp.range : "today";
  const range: RangeKey = RANGES.some((r) => r.key === rawRange)
    ? (rawRange as RangeKey)
    : "today";
  const rangeLabel = RANGES.find((r) => r.key === range)?.label ?? "Today";

  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 60);

  const rawPage = typeof sp.page === "string" ? parseInt(sp.page, 10) : 1;
  const page =
    Number.isFinite(rawPage) && rawPage >= 1 ? Math.min(rawPage, 10_000) : 1;
  const offset = (page - 1) * PAGE_SIZE;

  // ---- Date range (Philippine time, midnight to midnight) ----------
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

  // ---- Transactions list (one page at a time) ----------------------
  let listQuery = supabase
    .from("sales")
    .select(
      "id, sale_no, cashier_name, total, created_at, sale_items(product_name, quantity, sale_type), payment_method, credit_amount, customers(name, phone, address)",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .range(offset, offset + PAGE_SIZE - 1);
  if (rangeStart) listQuery = listQuery.gte("created_at", rangeStart.toISOString());
  if (q) {
    if (/^#?\d{1,9}$/.test(q)) {
      listQuery = listQuery.eq("sale_no", Number(q.replace("#", "")));
    } else {
      // Escape LIKE wildcards so "%" and "_" are searched literally.
      const safe = q.replace(/[\\%_]/g, "\\$&");
      // Customer name or phone, or cashier name.
      const [byName, byPhone] = await Promise.all([
        supabase.from("customers").select("id").ilike("name", `%${safe}%`).limit(100),
        supabase.from("customers").select("id").ilike("phone", `%${safe}%`).limit(100),
      ]);
      const ids = [...new Set([...(byName.data ?? []), ...(byPhone.data ?? [])].map((c) => c.id))];
      const cashier = q.replace(/["\\%_*]/g, "");
      listQuery = ids.length
        ? listQuery.or(`customer_id.in.(${ids.join(",")}),cashier_name.ilike."%${cashier}%"`)
        : listQuery.ilike("cashier_name", `%${safe}%`);
    }
  }

  // ---- Totals for the selected range, calculated in SQL ------------
  const summaryQuery = supabase.rpc("sales_range_summary", {
    p_from: rangeStart ? rangeStart.toISOString() : null,
    p_to: null,
  });

  // ---- Utang collected, tanks returned, deposits refunded (not sales)
  let payQuery = supabase
    .from("payments")
    .select("id, customer_id, method, amount, created_at")
    .is("sale_id", null)
    .in("method", ["cash", "gcash"])
    .order("created_at", { ascending: false })
    .limit(500);
  let retQuery = supabase
    .from("tank_loans")
    .select("id, customer_id, size_kg, quantity, created_at")
    .is("sale_id", null)
    .eq("is_opening", false)
    .lt("quantity", 0)
    .order("created_at", { ascending: false })
    .limit(500);
  let depQuery = supabase
    .from("cylinder_deposits")
    .select("id, customer_id, product_name, refund_amount, returned_at")
    .eq("status", "returned")
    .order("returned_at", { ascending: false })
    .limit(500);
  if (rangeStart) {
    payQuery = payQuery.gte("created_at", rangeStart.toISOString());
    retQuery = retQuery.gte("created_at", rangeStart.toISOString());
    depQuery = depQuery.gte("returned_at", rangeStart.toISOString());
  }

  const [listRes, summaryRes, payRes, retRes, depRes] = await Promise.all([
    listQuery,
    summaryQuery,
    payQuery,
    retQuery,
    depQuery,
  ]);

  const pays = payRes.data ?? [];
  const rets = retRes.data ?? [];
  const deps = depRes.data ?? [];
  const custIds = [
    ...new Set(
      [...pays, ...rets, ...deps].map((r) => r.customer_id).filter(Boolean).map(String),
    ),
  ];
  const custNames = new Map<string, string>();
  if (custIds.length) {
    const { data: cs } = await supabase.from("customers").select("id, name").in("id", custIds);
    for (const c of cs ?? []) custNames.set(String(c.id), String(c.name));
  }
  const utangCollected = pays.reduce((s, r) => s + Number(r.amount || 0), 0);
  const tanksReturned = rets.reduce((s, r) => s + Math.abs(Number(r.quantity || 0)), 0);
  const depositsRefunded = deps.reduce((s, r) => s + Number(r.refund_amount || 0), 0);
  const collections = [
    ...pays.map((r) => ({
      key: `p${r.id}`,
      at: String(r.created_at),
      who: custNames.get(String(r.customer_id)) ?? "Customer",
      kind: "pay" as const,
      text: `Utang payment · ${r.method === "gcash" ? "GCash" : "Cash"}`,
      value: peso2.format(Number(r.amount)),
    })),
    ...rets.map((r) => ({
      key: `r${r.id}`,
      at: String(r.created_at),
      who: custNames.get(String(r.customer_id)) ?? "Customer",
      kind: "ret" as const,
      text: "Returned cylinder (R.C)",
      value: `${Math.abs(Number(r.quantity))} × ${r.size_kg ?? "?"} kg`,
    })),
    ...deps.map((r) => ({
      key: `d${r.id}`,
      at: String(r.returned_at),
      who: custNames.get(String(r.customer_id)) ?? "Customer",
      kind: "dep" as const,
      text: `Deposit refunded · ${r.product_name}`,
      value: peso2.format(Number(r.refund_amount || 0)),
    })),
  ]
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .slice(0, 15);

  const rows = (listRes.data ?? []) as unknown as SaleRow[];
  const totalRows = listRes.count ?? 0;
  const lastPage = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));

  const sRow = (Array.isArray(summaryRes.data)
    ? summaryRes.data[0]
    : summaryRes.data) as Summary | null | undefined;
  const salesAmount = Number(sRow?.sales_amount ?? 0);
  const depositAmount = Number(sRow?.deposit_amount ?? 0);
  const cashTotal = Number(sRow?.total_amount ?? 0);
  const txCount = Number(sRow?.sale_count ?? 0);
  const cylinders = Number(sRow?.cylinders_sold ?? 0);
  const avg = txCount ? salesAmount / txCount : 0;

  const href = (key: string, p = 1) =>
    `/sales?range=${key}${q ? `&q=${encodeURIComponent(q)}` : ""}${p > 1 ? `&page=${p}` : ""}`;
  const filtered = q !== "" || range !== "all";

  return (
    <SalesShell>
      <div className="mx-auto w-full max-w-7xl pb-4">
        {/* Header */}
        <header className="gp-fade-up flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-neutral-400">
              Totals below cover: {rangeLabel.toLowerCase()}
            </p>
            <h1 className={`${HEADING} text-2xl font-semibold tracking-tight text-white sm:text-3xl`}>
              Sales
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {ctx.profile.role === "owner" && (
              <Link
                href="/sales/catalog"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-neutral-800 bg-neutral-900 px-4 text-sm font-medium text-neutral-200 transition hover:border-neutral-700 hover:bg-neutral-800"
              >
                <Settings2 className="size-4" aria-hidden="true" />
                Catalog
              </Link>
            )}
            {[
              ["/sales/return", "Return cylinder"],
              ["/sales/return/deposits", "Deposits held"],
              ["/sales/accounts", "Utang & tanks"],
              ["/sales/report", "Daily report"],
            ].map(([to, label]) => (
              <Link
                key={to}
                href={to}
                className="inline-flex h-11 items-center rounded-xl border border-neutral-800 bg-neutral-900 px-4 text-sm font-medium text-neutral-200 transition hover:border-neutral-700 hover:bg-neutral-800"
              >
                {label}
              </Link>
            ))}
            <Link
              href="/sales/new"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 text-sm font-semibold text-white shadow-lg shadow-orange-500/20 transition hover:bg-orange-400 active:scale-[0.98]"
            >
              <Plus className="size-4" aria-hidden="true" />
              New sale
            </Link>
          </div>
        </header>

        {summaryRes.error ? (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
          >
            Couldn&apos;t load the totals. Please refresh the page.
          </p>
        ) : null}

        {/* Summary for the selected range */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
          <StatTile
            label="Sales"
            icon={Banknote}
            tone="orange"
            hint={`Billed ${peso2.format(cashTotal)} incl. deposits and utang`}
            delay={60}
          >
            <CountUp value={salesAmount} prefix="₱" />
          </StatTile>
          <StatTile
            label="Deposits held"
            icon={Wallet}
            tone="violet"
            hint={`Refundable, not sales · ${peso2.format(depositsRefunded)} refunded`}
            delay={120}
          >
            <CountUp value={depositAmount} prefix="₱" />
          </StatTile>
          <StatTile
            label="Transactions"
            icon={Receipt}
            tone="sky"
            hint={`Average ${peso2.format(avg)} per sale`}
            delay={180}
          >
            <CountUp value={txCount} />
          </StatTile>
          <StatTile
            label="Cylinders sold"
            icon={Package}
            tone="emerald"
            hint="Exchange, new and refill"
            delay={240}
          >
            <CountUp value={cylinders} />
          </StatTile>
          <StatTile
            label="Utang collected"
            icon={HandCoins}
            tone="emerald"
            hint={`${pays.length} ${pays.length === 1 ? "payment" : "payments"} · ${tanksReturned} tank${tanksReturned === 1 ? "" : "s"} returned`}
            delay={300}
          >
            <CountUp value={utangCollected} prefix="₱" />
          </StatTile>
        </div>

        {/* Filters */}
        <div
          className="gp-fade-up mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          style={d(300)}
        >
          <nav
            aria-label="Date range"
            className="inline-flex w-fit flex-wrap gap-1 rounded-xl border border-neutral-800 bg-neutral-900 p-1"
          >
            {RANGES.map((r) => (
              <Link
                key={r.key}
                href={href(r.key)}
                aria-current={range === r.key ? "page" : undefined}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  range === r.key
                    ? "bg-orange-500 text-white"
                    : "text-neutral-400 hover:text-neutral-100"
                }`}
              >
                {r.label}
              </Link>
            ))}
          </nav>
          <form action="/sales" className="relative w-full sm:w-80">
            <input type="hidden" name="range" value={range} />
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-500"
              aria-hidden="true"
            />
            <input
              name="q"
              defaultValue={q}
              placeholder="Search sale #, customer or cashier"
              aria-label="Search sales"
              className="h-11 w-full rounded-xl border border-neutral-800 bg-neutral-900 pl-9 pr-3 text-sm text-neutral-100 outline-none transition placeholder:text-neutral-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
            />
          </form>
        </div>

        {/* List */}
        <section
          className="gp-fade-up mt-4 rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 sm:p-6"
          style={d(360)}
        >
          <div className="flex items-end justify-between gap-3">
            <h2 className={`${HEADING} text-lg font-semibold text-white`}>Transactions</h2>
            <p className="text-sm text-neutral-500">
              {totalRows === 0
                ? "0 sales"
                : `${offset + 1}–${offset + rows.length} of ${totalRows} ${totalRows === 1 ? "sale" : "sales"}`}
            </p>
          </div>

          <div className="mt-4">
            {listRes.error ? (
              <div
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
              >
                Couldn&apos;t load sales.{" "}
                {page > 1 ? (
                  <Link href={href(range)} className="font-medium underline">
                    Back to the first page
                  </Link>
                ) : (
                  "Please refresh the page."
                )}
              </div>
            ) : rows.length === 0 ? (
              <div className="flex flex-col items-center py-14 text-center">
                <div className="flex size-12 items-center justify-center rounded-full bg-orange-500/10 text-orange-400">
                  <Receipt className="size-5" aria-hidden="true" />
                </div>
                <p className="mt-4 text-sm font-medium text-white">
                  {filtered ? "No sales match these filters" : "No sales yet"}
                </p>
                <p className="mt-1 text-sm text-neutral-400">
                  {filtered
                    ? "Try a different date range or search."
                    : "Your first sale will show up here."}
                </p>
                <Link
                  href="/sales/new"
                  className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-400"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  New sale
                </Link>
              </div>
            ) : (
              <div className="-mx-2">
                <div className="hidden grid-cols-[6.5rem_1fr_1fr_8rem_7rem] gap-3 px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-500 sm:grid">
                  <span>Sale</span>
                  <span>Customer</span>
                  <span>Items</span>
                  <span>Cashier</span>
                  <span className="text-right">Total</span>
                </div>
                <ul className="divide-y divide-neutral-800">
                  {rows.map((s, i) => {
                    const sum = summarize(s.sale_items);
                    return (
                      <li key={s.id} className="gp-fade-up" style={d(Math.min(i, 10) * 40)}>
                        <Link
                          href={`/sales/${s.id}`}
                          className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-neutral-800/50 sm:grid-cols-[6.5rem_1fr_1fr_8rem_7rem]"
                        >
                          <div>
                            <p className="font-mono text-sm font-medium text-white">
                              {saleNo(s.sale_no)}
                            </p>
                            <p className="text-xs text-neutral-500">{formatShort(s.created_at)}</p>
                          </div>
                          <div className="col-span-3 row-start-2 min-w-0 sm:col-span-1 sm:row-start-auto">
                            <p className="truncate text-sm text-neutral-200">
                              {s.customers?.name ?? "Walk-in"}
                            </p>
                            <p className="truncate text-xs text-neutral-500">
                              {[s.customers?.phone, s.customers?.address].filter(Boolean).join(" · ")}
                            </p>
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm text-neutral-200">{sum.text}</p>
                            {sum.type && <p className="text-xs text-neutral-500">{sum.type}</p>}
                          </div>
                          <p className="hidden truncate text-sm text-neutral-400 sm:block">
                            {s.cashier_name ?? "—"}
                          </p>
                          <p className="text-right text-sm font-semibold tabular-nums text-white">
                            {peso2.format(Number(s.total))}
                            <span className={`block text-xs font-normal ${Number(s.credit_amount) > 0 ? "text-red-300" : "text-neutral-500"}`}>
                              {PAID[s.payment_method] ?? s.payment_method}
                              {Number(s.credit_amount) > 0 && s.payment_method !== "credit" ? " + utang" : ""}
                            </span>
                          </p>
                        </Link>
                      </li>
                    );
                  })}
                </ul>

                {lastPage > 1 && (
                  <nav
                    aria-label="Pages"
                    className="mt-4 flex items-center justify-between border-t border-neutral-800 px-3 pt-4"
                  >
                    {page > 1 ? (
                      <Link
                        href={href(range, page - 1)}
                        className="inline-flex h-10 items-center gap-1 rounded-xl border border-neutral-700 px-3 text-sm font-medium text-neutral-200 transition hover:bg-neutral-800"
                      >
                        <ChevronLeft className="size-4" aria-hidden="true" />
                        Newer
                      </Link>
                    ) : (
                      <span />
                    )}
                    <p className="text-xs text-neutral-500">
                      Page {page} of {lastPage}
                    </p>
                    {page < lastPage ? (
                      <Link
                        href={href(range, page + 1)}
                        className="inline-flex h-10 items-center gap-1 rounded-xl border border-neutral-700 px-3 text-sm font-medium text-neutral-200 transition hover:bg-neutral-800"
                      >
                        Older
                        <ChevronRight className="size-4" aria-hidden="true" />
                      </Link>
                    ) : (
                      <span />
                    )}
                  </nav>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Utang payments, returned cylinders and deposit refunds */}
        <section className="gp-fade-up mt-4 rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 sm:p-6">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className={`${HEADING} text-lg font-semibold text-white`}>
                Utang payments, returned cylinders &amp; deposit refunds
              </h2>
              <p className="text-xs text-neutral-500">
                Money collected on utang, tanks brought back, and deposits refunded. Not counted as new sales.
              </p>
            </div>
            <Link href="/sales/accounts" className="text-sm font-medium text-orange-400 hover:text-orange-300">
              Open Utang &amp; tanks
            </Link>
          </div>
          {collections.length === 0 ? (
            <p className="mt-6 text-center text-sm text-neutral-500">
              None in {rangeLabel.toLowerCase()}.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-neutral-800">
              {collections.map((c) => (
                <li key={c.key} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
                        c.kind === "pay"
                          ? "bg-emerald-500/10 text-emerald-400"
                          : c.kind === "ret"
                            ? "bg-sky-500/10 text-sky-400"
                            : "bg-violet-500/10 text-violet-400"
                      }`}
                    >
                      {c.kind === "pay" ? (
                        <HandCoins className="size-4" aria-hidden="true" />
                      ) : c.kind === "ret" ? (
                        <RotateCcw className="size-4" aria-hidden="true" />
                      ) : (
                        <Wallet className="size-4" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm text-neutral-200">{c.who}</p>
                      <p className="truncate text-xs text-neutral-500">
                        {c.text} · {formatShort(c.at)}
                      </p>
                    </div>
                  </div>
                  <p className="shrink-0 text-sm font-semibold tabular-nums text-white">{c.value}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </SalesShell>
  );
});