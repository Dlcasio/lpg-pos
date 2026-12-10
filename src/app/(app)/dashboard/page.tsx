import Link from "next/link";
import { connection } from "next/server";
import { Plus_Jakarta_Sans } from "next/font/google";
import { ArrowDownRight, ArrowUpRight, Banknote, HandCoins, Package, Plus, ShoppingCart, Truck } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { streamed } from "@/components/streamed";
import { createClient } from "@/lib/supabase/server";
import { STATUS_LABEL, deliveryNo, peso, type DeliveryStatus } from "@/lib/deliveries";

export const instant = false;

const font = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap" });

const DAY = 86_400_000;
const MANILA_OFFSET = 8 * 60 * 60 * 1000;
const LOW_STOCK = 5; // cylinders at or below this count as "low"

function dayStart(daysAgo: number) {
  const local = new Date(Date.now() + MANILA_OFFSET);
  local.setUTCHours(0, 0, 0, 0);
  return new Date(local.getTime() - MANILA_OFFSET - daysAgo * DAY);
}

const num = (v: unknown) => Number(v) || 0;
const inRangeAt = (t: unknown, from: Date) => new Date(String(t)).getTime() >= from.getTime();

const weekday = new Intl.DateTimeFormat("en-PH", { weekday: "short", timeZone: "Asia/Manila" });
const timeFmt = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Manila",
});

function greetingFor(now: Date) {
  const h =
    Number(
      new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Manila" }).format(now),
    ) % 24;
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

const PILL: Record<DeliveryStatus, string> = {
  pending: "bg-orange-500/15 text-orange-300 ring-orange-500/30",
  out_for_delivery: "bg-sky-500/15 text-sky-300 ring-sky-500/30",
  delivered: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
  completed: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
  cancelled: "bg-neutral-500/15 text-neutral-400 ring-neutral-500/30",
};

export default streamed(async function DashboardPage() {
  await connection();
  const ctx = await requireRole(["owner", "cashier"]);
  const supabase = await createClient();

  const now = new Date();
  const start13 = dayStart(13);
  const start6 = dayStart(6);
  const todayStart = dayStart(0);

  const [ordersRes, openRes, stockRes, eventsRes, custRes, posDays, posPrevRes, utangRes] = await Promise.all([
    supabase
      .from("delivery_orders")
      .select("status, expected_total, created_at")
      .gte("created_at", start13.toISOString()),
    supabase
      .from("delivery_orders")
      .select("id, order_no, status, customer_name, expected_total, cash_collected, created_at")
      .in("status", ["pending", "out_for_delivery", "delivered"])
      .order("created_at", { ascending: false }),
    supabase
      .from("products")
      .select("id, name, size_kg, stock_full")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("delivery_events")
      .select("id, order_id, event, details, created_at")
      .order("created_at", { ascending: false })
      .limit(8),
    supabase
      .from("customers")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true)
      .eq("is_walk_in", false),
    // Counter (POS) sales per day for the last 7 days, same totals as the Sales page
    Promise.all(
      Array.from({ length: 7 }, (_, i) =>
        supabase.rpc("sales_range_summary", {
          p_from: new Date(start6.getTime() + i * DAY).toISOString(),
          p_to: new Date(start6.getTime() + (i + 1) * DAY).toISOString(),
        }),
      ),
    ),
    // Previous 7 days (for the comparison)
    supabase.rpc("sales_range_summary", {
      p_from: start13.toISOString(),
      p_to: start6.toISOString(),
    }),
    // Utang payments collected (not new sales)
    supabase
      .from("payments")
      .select("amount, created_at")
      .is("sale_id", null)
      .in("method", ["cash", "gcash"])
      .gte("created_at", start13.toISOString())
      .limit(2000),
  ]);

  const orders = ordersRes.data ?? [];
  const open = openRes.data ?? [];
  const products = stockRes.data ?? [];
  const events = eventsRes.data ?? [];
  const customerCount = custRes.count ?? 0;
  const posAmount = (r: { data: unknown }) => {
    const row = (Array.isArray(r.data) ? r.data[0] : r.data) as { sales_amount?: unknown } | null | undefined;
    return num(row?.sales_amount);
  };
  const posPerDay = posDays.map(posAmount);
  const posToday = posPerDay[6] ?? 0;
  const posCountToday = (() => {
    const r = posDays[6];
    const row = (Array.isArray(r?.data) ? r.data[0] : r?.data) as { sale_count?: unknown } | null | undefined;
    return num(row?.sale_count);
  })();
  const utangPays = (utangRes.data ?? []) as { amount: unknown; created_at: unknown }[];
  const utangToday = utangPays.filter((p) => inRangeAt(p.created_at, todayStart)).reduce((s, p) => s + num(p.amount), 0);
  const utang7 = utangPays.filter((p) => inRangeAt(p.created_at, start6)).reduce((s, p) => s + num(p.amount), 0);

  // ---- Sales (completed deliveries) ----
  const done = orders.filter((o) => o.status === "completed");
  const inRange = (o: { created_at: unknown }, from: Date, to?: Date) => {
    const t = new Date(String(o.created_at)).getTime();
    return t >= from.getTime() && (!to || t < to.getTime());
  };
  const salesThis =
    done.filter((o) => inRange(o, start6)).reduce((s, o) => s + num(o.expected_total), 0) +
    posPerDay.reduce((s, v) => s + v, 0);
  const salesPrev =
    done.filter((o) => inRange(o, start13, start6)).reduce((s, o) => s + num(o.expected_total), 0) +
    posAmount(posPrevRes);
  const delta = salesPrev > 0 ? ((salesThis - salesPrev) / salesPrev) * 100 : null;
  const salesToday =
    done.filter((o) => inRange(o, todayStart)).reduce((s, o) => s + num(o.expected_total), 0) + posToday;
  const ordersToday = orders.filter((o) => inRange(o, todayStart)).length + posCountToday;

  // ---- Open work ----
  const inProgress = open.filter((o) => o.status === "pending" || o.status === "out_for_delivery").length;
  const awaiting = open.filter((o) => o.status === "delivered");
  const cashToReceive = awaiting.reduce((s, o) => s + num(o.cash_collected), 0);

  // ---- Stock ----
  const stock = products.map((p) => ({
    id: String(p.id),
    name: String(p.name),
    full: num(p.stock_full),
  }));
  const lowStock = stock.filter((s) => s.full <= LOW_STOCK).length;
  const maxStock = Math.max(1, ...stock.map((s) => s.full));

  // ---- 7-day chart ----
  const days = Array.from({ length: 7 }, (_, i) => ({
    label: weekday.format(new Date(start6.getTime() + i * DAY)),
    value: 0,
  }));
  for (const o of done) {
    const t = new Date(String(o.created_at)).getTime();
    if (t < start6.getTime()) continue;
    const idx = Math.min(6, Math.floor((t - start6.getTime()) / DAY));
    days[idx].value += num(o.expected_total);
  }
  posPerDay.forEach((v, i) => {
    days[i].value += v;
  });
  const maxDay = Math.max(1, ...days.map((d) => d.value));

  const firstName =
    ctx.profile.fullName?.trim().split(" ")[0] || ctx.email?.split("@")[0] || "there";
  const dateLabel = now.toLocaleDateString("en-PH", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Manila",
  });

  return (
    <div
      className={`${font.className} min-h-[calc(100svh-6rem)] w-full rounded-2xl bg-black p-4 text-neutral-100 sm:p-8`}
    >
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-orange-500">{dateLabel}</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
              {greetingFor(now)}, {firstName}
            </h1>
            <p className="mt-1 text-sm text-neutral-400">Here&apos;s how {ctx.storeName} is doing today.</p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/deliveries/new"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 text-sm font-medium text-neutral-200 transition hover:bg-white/[0.08]"
            >
              <Truck className="size-4" aria-hidden="true" />
              New delivery
            </Link>
            <Link
              href="/sales"
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-orange-600 px-4 text-sm font-medium text-white shadow-lg shadow-orange-600/20 transition hover:bg-orange-500 active:scale-[0.98]"
            >
              <Plus className="size-4" aria-hidden="true" />
              New sale
            </Link>
          </div>
        </div>

        {/* KPIs */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <Kpi
            label="Sales today"
            icon={ShoppingCart}
            value={peso.format(salesToday)}
            hint={`${ordersToday} ${ordersToday === 1 ? "sale" : "sales"} today`}
            accent="text-orange-400"
          />
          <Kpi
            label="Utang collected today"
            icon={HandCoins}
            value={peso.format(utangToday)}
            hint={`${peso.format(utang7)} in the last 7 days`}
            accent="text-emerald-400"
          />
          <Kpi
            label="Deliveries in progress"
            icon={Truck}
            value={String(inProgress)}
            hint={`${awaiting.length} awaiting payment`}
            accent="text-sky-400"
          />
          <Kpi
            label="Low stock"
            icon={Package}
            value={String(lowStock)}
            hint={`of ${stock.length} cylinder types`}
            accent={lowStock > 0 ? "text-red-400" : "text-emerald-400"}
          />
          <Kpi
            label="Cash to receive"
            icon={Banknote}
            value={peso.format(cashToReceive)}
            hint="Collected by riders, not yet confirmed"
            accent="text-amber-400"
          />
        </div>

        {/* Chart + stock */}
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <Panel
            className="lg:col-span-2"
            title="Sales, last 7 days"
            subtitle="Counter sales + completed deliveries"
            right={
              <div className="text-right">
                <p className="text-xl font-semibold tabular-nums">{peso.format(salesThis)}</p>
                {delta !== null ? (
                  <p
                    className={`inline-flex items-center gap-0.5 text-xs font-medium ${
                      delta >= 0 ? "text-emerald-400" : "text-red-400"
                    }`}
                  >
                    {delta >= 0 ? (
                      <ArrowUpRight className="size-3.5" aria-hidden="true" />
                    ) : (
                      <ArrowDownRight className="size-3.5" aria-hidden="true" />
                    )}
                    {Math.abs(delta).toFixed(1)}% vs previous 7 days
                  </p>
                ) : (
                  <p className="text-xs text-neutral-500">No earlier data to compare</p>
                )}
              </div>
            }
          >
            <div
              role="img"
              aria-label={`Sales per day: ${days.map((d) => `${d.label} ${peso.format(d.value)}`).join(", ")}`}
              className="mt-6 flex h-56 items-end gap-3"
            >
              {days.map((d, i) => (
                <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                  <span className="text-[11px] tabular-nums text-neutral-500">
                    {d.value > 0 ? peso.format(d.value).replace(".00", "") : ""}
                  </span>
                  <div
                    title={`${d.label}: ${peso.format(d.value)}`}
                    className="w-full rounded-lg bg-gradient-to-t from-orange-700 to-orange-400"
                    style={{ height: `${Math.max(2, (d.value / maxDay) * 100)}%`, opacity: d.value ? 1 : 0.15 }}
                  />
                  <span className="text-[11px] text-neutral-400">{d.label}</span>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Cylinder stock" subtitle="Full cylinders per product" action={<ViewAll href="/inventory" />}>
            {stock.length === 0 ? (
              <Empty text="No products yet." />
            ) : (
              <ul className="mt-4 space-y-4">
                {stock.map((s) => {
                  const tone =
                    s.full <= LOW_STOCK ? "bg-red-500" : s.full <= LOW_STOCK * 2 ? "bg-amber-500" : "bg-emerald-500";
                  return (
                    <li key={s.id}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="truncate text-neutral-200">{s.name}</span>
                        <span className="tabular-nums text-neutral-400">{s.full}</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div
                          className={`h-full rounded-full ${tone}`}
                          style={{ width: `${Math.max(2, (s.full / maxStock) * 100)}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>

        {/* Deliveries + activity */}
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <Panel
            className="lg:col-span-2"
            title="Active deliveries"
            subtitle={`${inProgress} in progress · ${awaiting.length} awaiting payment`}
            action={<ViewAll href="/deliveries" />}
          >
            {open.length === 0 ? (
              <Empty text="Nothing on the road right now." />
            ) : (
              <ul className="mt-3 divide-y divide-white/5">
                {open.slice(0, 8).map((o) => {
                  const status = String(o.status) as DeliveryStatus;
                  return (
                    <li key={String(o.id)}>
                      <Link
                        href={`/deliveries/${o.id}`}
                        className="flex items-center justify-between gap-3 rounded-lg px-1 py-3 transition hover:bg-white/[0.04]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {deliveryNo(num(o.order_no))}
                            <span className="font-normal text-neutral-400">
                              {" "}
                              · {String(o.customer_name ?? "Customer")}
                            </span>
                          </p>
                          <p className="text-xs text-neutral-500">
                            {timeFmt.format(new Date(String(o.created_at)))} · {peso.format(num(o.expected_total))}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${PILL[status] ?? ""}`}
                        >
                          {STATUS_LABEL[status] ?? status}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel title="Recent activity" subtitle={`${customerCount} active customers`}>
            {events.length === 0 ? (
              <Empty text="No activity yet." />
            ) : (
              <ul className="mt-4 space-y-4">
                {events.map((e) => (
                  <li key={String(e.id)} className="flex gap-3">
                    <span className="mt-1.5 size-2 shrink-0 rounded-full bg-orange-500" aria-hidden="true" />
                    <div className="min-w-0">
                      <Link
                        href={`/deliveries/${e.order_id}`}
                        className="text-sm capitalize text-neutral-200 hover:underline"
                      >
                        {String(e.event).replace(/_/g, " ")}
                      </Link>
                      {e.details ? (
                        <p className="truncate text-xs text-neutral-500">{String(e.details)}</p>
                      ) : null}
                      <p className="text-xs text-neutral-600">{timeFmt.format(new Date(String(e.created_at)))}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
});

function Kpi({
  label,
  icon: Icon,
  value,
  hint,
  accent,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }>;
  value: string;
  hint: string;
  accent: string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition hover:bg-white/[0.05]">
      <div className="flex items-center justify-between">
        <p className="text-sm text-neutral-400">{label}</p>
        <span className="flex size-9 items-center justify-center rounded-xl bg-white/[0.06]">
          <Icon className={`size-4 ${accent}`} aria-hidden="true" />
        </span>
      </div>
      <p className="mt-4 text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
      <p className="mt-1 truncate text-xs text-neutral-500">{hint}</p>
    </div>
  );
}

function Panel({
  title,
  subtitle,
  action,
  right,
  className = "",
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  right?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`rounded-2xl border border-white/10 bg-white/[0.03] p-5 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          {subtitle ? <p className="mt-0.5 text-xs text-neutral-500">{subtitle}</p> : null}
        </div>
        {right ?? action}
      </div>
      {children}
    </section>
  );
}

function ViewAll({ href }: { href: string }) {
  return (
    <Link href={href} className="text-xs font-medium text-orange-400 hover:text-orange-300">
      View all
    </Link>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="mt-8 text-center text-sm text-neutral-500">{text}</p>;
}