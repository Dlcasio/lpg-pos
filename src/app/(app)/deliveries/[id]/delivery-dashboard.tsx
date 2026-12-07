import Link from "next/link";
import { connection } from "next/server";
import { Ban, CircleCheck, HandCoins, Plus, Truck, ArrowUpRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { TABS, STATUS_LABEL, deliveryNo, peso, type DeliveryStatus } from "@/lib/deliveries";

const DAY = 86_400_000;
const MANILA_OFFSET = 8 * 60 * 60 * 1000;
const HEADING = "[font-family:var(--font-display)]";

// Start of a calendar day in Manila time, as a UTC Date.
function dayStart(daysAgo: number) {
  const local = new Date(Date.now() + MANILA_OFFSET);
  local.setUTCHours(0, 0, 0, 0);
  return new Date(local.getTime() - MANILA_OFFSET - daysAgo * DAY);
}

const weekday = new Intl.DateTimeFormat("en-PH", { weekday: "short", timeZone: "Asia/Manila" });
const longDate = new Intl.DateTimeFormat("en-PH", {
  weekday: "long",
  month: "long",
  day: "numeric",
  timeZone: "Asia/Manila",
});
const timeFmt = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Manila",
});

const num = (v: unknown) => Number(v) || 0;

const PILL: Record<DeliveryStatus, string> = {
  pending: "bg-orange-500/15 text-orange-300 ring-orange-500/30",
  out_for_delivery: "bg-sky-500/15 text-sky-300 ring-sky-500/30",
  delivered: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
  completed: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
  cancelled: "bg-neutral-500/15 text-neutral-400 ring-neutral-500/30",
};

const CARD: Record<string, { icon: typeof Truck; tint: string; hover: string }> = {
  ongoing: {
    icon: Truck,
    tint: "bg-orange-500/10 text-orange-400",
    hover: "hover:border-orange-500/40",
  },
  awaiting: {
    icon: HandCoins,
    tint: "bg-amber-500/10 text-amber-400",
    hover: "hover:border-amber-500/40",
  },
  completed: {
    icon: CircleCheck,
    tint: "bg-emerald-500/10 text-emerald-400",
    hover: "hover:border-emerald-500/40",
  },
  cancelled: {
    icon: Ban,
    tint: "bg-neutral-500/10 text-neutral-400",
    hover: "hover:border-neutral-500/50",
  },
};

export async function DeliveryDashboard() {
  await connection(); // must run before any Date.now() call

  const supabase = await createClient();
  const start6 = dayStart(6);
  const todayStart = dayStart(0);

  const [weekRes, openRes, recentRes] = await Promise.all([
    supabase
      .from("delivery_orders")
      .select("status, expected_total, created_at")
      .gte("created_at", start6.toISOString()),
    supabase
      .from("delivery_orders")
      .select("status, cash_collected")
      .in("status", ["pending", "out_for_delivery", "delivered"]),
    supabase
      .from("delivery_orders")
      .select("id, order_no, status, customer_name, expected_total, created_at")
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const week = weekRes.data ?? [];
  const open = openRes.data ?? [];
  const recent = recentRes.data ?? [];

  const ongoing = open.filter((o) => o.status === "pending" || o.status === "out_for_delivery").length;
  const awaitingRows = open.filter((o) => o.status === "delivered");
  const cashToReceive = awaitingRows.reduce((s, o) => s + num(o.cash_collected), 0);
  const completed = week.filter((o) => o.status === "completed");
  const cancelled = week.filter((o) => o.status === "cancelled").length;
  const sales7 = completed.reduce((s, o) => s + num(o.expected_total), 0);
  const today = week.filter((o) => new Date(String(o.created_at)) >= todayStart).length;
  const finished = completed.length + cancelled;
  const rate = finished > 0 ? Math.round((completed.length / finished) * 100) : null;

  const counts: Record<string, number> = {
    ongoing,
    awaiting: awaitingRows.length,
    completed: completed.length,
    cancelled,
  };
  const hints: Record<string, string> = {
    ongoing: "In progress right now",
    awaiting: cashToReceive > 0 ? `${peso.format(cashToReceive)} to receive` : "Waiting for payment",
    completed: "Last 7 days",
    cancelled: "Last 7 days",
  };

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start6.getTime() + i * DAY);
    return {
      label: i === 6 ? "Today" : weekday.format(d),
      isToday: i === 6,
      done: 0,
      cancelled: 0,
      active: 0,
    };
  });
  for (const o of week) {
    const idx = Math.min(
      6,
      Math.max(0, Math.floor((new Date(String(o.created_at)).getTime() - start6.getTime()) / DAY)),
    );
    if (o.status === "completed") days[idx].done++;
    else if (o.status === "cancelled") days[idx].cancelled++;
    else days[idx].active++;
  }

  const peak = Math.max(1, ...days.map((d) => d.done + d.cancelled + d.active));
  const top = peak <= 4 ? 4 : Math.ceil(peak / 4) * 4; // chart ceiling, divisible by 4
  const ticks = [0, 1, 2, 3, 4].map((i) => (top * i) / 4);

  return (
    <section
      aria-label="Deliveries dashboard"
      className="flex min-h-[calc(100svh-6rem)] w-full flex-col gap-6 rounded-3xl border border-neutral-800 bg-neutral-950 p-5 text-neutral-100 sm:p-8"
    >
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-neutral-400">{longDate.format(new Date())}</p>
          <h1 className={`${HEADING} text-2xl font-semibold tracking-tight text-white sm:text-3xl`}>
            Deliveries
          </h1>
        </div>
        <Link
          href="/deliveries/new"
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-orange-500 px-5 text-sm font-semibold text-white shadow-lg shadow-orange-500/20 transition hover:bg-orange-400 active:scale-[0.98]"
        >
          <Plus className="size-4" aria-hidden="true" />
          New delivery
        </Link>
      </header>

      {/* Status cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {TABS.map((t) => {
          const s = CARD[t.key];
          const Icon = s.icon;
          return (
            <Link
              key={t.key}
              href={`/deliveries?tab=${t.key}`}
              className={`group rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 transition hover:-translate-y-0.5 hover:bg-neutral-900 sm:p-5 ${s.hover}`}
            >
              <div className="flex items-center justify-between">
                <span className={`flex size-10 items-center justify-center rounded-xl ${s.tint}`}>
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <ArrowUpRight
                  className="size-4 text-neutral-600 transition group-hover:text-neutral-300"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-4 text-sm font-medium text-neutral-400">{t.label}</p>
              <p
                className={`${HEADING} mt-1 text-4xl font-semibold tabular-nums tracking-tight text-white`}
              >
                {counts[t.key]}
              </p>
              <p className="mt-1 truncate text-xs text-neutral-500">{hints[t.key]}</p>
            </Link>
          );
        })}
      </div>

      <div className="grid flex-1 gap-4 sm:gap-5 xl:grid-cols-12">
        {/* Chart */}
        <div className="flex min-h-[26rem] flex-col rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 sm:p-6 xl:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className={`${HEADING} text-base font-semibold text-white`}>Orders this week</h2>
              <p className="text-sm text-neutral-400">Last 7 days, by status</p>
            </div>
            <div className="flex gap-4 text-xs text-neutral-400">
              <Legend color="bg-emerald-500" label="Completed" />
              <Legend color="bg-orange-500" label="In progress" />
              <Legend color="bg-neutral-600" label="Cancelled" />
            </div>
          </div>

          <div className="mt-5 grid grid-cols-3 divide-x divide-neutral-800 rounded-xl border border-neutral-800 bg-neutral-950/60 py-3">
            <Stat label="Orders today" value={String(today)} />
            <Stat label="Sales (7 days)" value={peso.format(sales7)} />
            <Stat label="Completion rate" value={rate === null ? "—" : `${rate}%`} />
          </div>

          <div className="mt-8 flex flex-1 flex-col">
            <div className="relative min-h-56 flex-1">
              {/* gridlines + y axis */}
              <div aria-hidden="true">
                {ticks.map((t, i) => (
                  <div
                    key={t}
                    className="absolute inset-x-0 flex translate-y-1/2 items-center gap-3"
                    style={{ bottom: `${(i / 4) * 100}%` }}
                  >
                    <span className="w-6 text-right text-[11px] tabular-nums text-neutral-500">{t}</span>
                    <span className={`h-px flex-1 ${i === 0 ? "bg-neutral-700" : "bg-neutral-800/70"}`} />
                  </div>
                ))}
              </div>

              {/* bars */}
              <div
                role="img"
                aria-label={`Orders per day, last 7 days: ${days
                  .map((d) => `${d.label} ${d.done + d.cancelled + d.active}`)
                  .join(", ")}`}
                className="absolute inset-0 ml-9 flex items-end gap-3 sm:gap-6"
              >
                {days.map((d) => {
                  const total = d.done + d.cancelled + d.active;
                  return (
                    <div key={d.label} className="flex h-full flex-1 items-end justify-center">
                      {total === 0 ? (
                        <div className="h-1 w-full max-w-16 rounded-full bg-neutral-800" />
                      ) : (
                        <div
                          className="relative w-full max-w-16"
                          style={{ height: `${(total / top) * 100}%` }}
                          title={`${d.label}: ${d.done} completed, ${d.active} in progress, ${d.cancelled} cancelled`}
                        >
                          <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-xs font-semibold tabular-nums text-neutral-200">
                            {total}
                          </span>
                          <div className="flex h-full flex-col-reverse overflow-hidden rounded-t-lg">
                            <div className="bg-emerald-500" style={{ flexGrow: d.done }} />
                            <div className="bg-orange-500" style={{ flexGrow: d.active }} />
                            <div className="bg-neutral-600" style={{ flexGrow: d.cancelled }} />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="ml-9 mt-3 flex gap-3 sm:gap-6">
              {days.map((d) => (
                <span
                  key={d.label}
                  className={`flex-1 text-center text-xs ${
                    d.isToday ? "font-semibold text-white" : "text-neutral-500"
                  }`}
                >
                  {d.label}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Recent */}
        <div className="flex flex-col rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 sm:p-6 xl:col-span-4">
          <h2 className={`${HEADING} text-base font-semibold text-white`}>Recent deliveries</h2>
          <p className="text-sm text-neutral-400">Latest 8 orders</p>

          {recent.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-neutral-800 text-neutral-400">
                <Truck className="size-6" aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-medium text-neutral-200">No deliveries yet</p>
              <Link
                href="/deliveries/new"
                className="mt-1 text-sm font-medium text-orange-400 hover:underline"
              >
                Create the first one
              </Link>
            </div>
          ) : (
            <ul className="-mx-2 mt-4 flex-1 divide-y divide-neutral-800">
              {recent.map((o) => {
                const status = String(o.status) as DeliveryStatus;
                const name = String(o.customer_name ?? "Customer");
                return (
                  <li key={String(o.id)}>
                    <Link
                      href={`/deliveries/${o.id}`}
                      className="flex items-center gap-3 rounded-xl px-2 py-3 transition hover:bg-neutral-800/50"
                    >
                      <span
                        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-neutral-800 text-sm font-semibold text-neutral-300"
                        aria-hidden="true"
                      >
                        {name.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-neutral-100">{name}</p>
                        <p className="truncate text-xs text-neutral-500">
                          {deliveryNo(num(o.order_no))} · {timeFmt.format(new Date(String(o.created_at)))}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className="text-sm font-semibold tabular-nums text-white">
                          {peso.format(num(o.expected_total))}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${PILL[status] ?? ""}`}
                        >
                          {STATUS_LABEL[status] ?? status}
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-4 sm:px-5">
      <p className="text-xs text-neutral-500">{label}</p>
      <p
        className={`${HEADING} mt-0.5 truncate text-lg font-semibold tabular-nums tracking-tight text-white sm:text-xl`}
      >
        {value}
      </p>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`size-2.5 rounded-sm ${color}`} aria-hidden="true" />
      {label}
    </span>
  );
}

export function DeliveryDashboardSkeleton() {
  return (
    <div
      className="flex min-h-[calc(100svh-6rem)] w-full animate-pulse flex-col gap-6 rounded-3xl border border-neutral-800 bg-neutral-950 p-5 sm:p-8"
      aria-busy="true"
    >
      <div className="h-14 w-64 rounded-xl bg-neutral-900" />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-40 rounded-2xl bg-neutral-900" />
        ))}
      </div>
      <div className="grid flex-1 gap-5 xl:grid-cols-12">
        <div className="min-h-[26rem] rounded-2xl bg-neutral-900 xl:col-span-8" />
        <div className="min-h-[26rem] rounded-2xl bg-neutral-900 xl:col-span-4" />
      </div>
    </div>
  );
}