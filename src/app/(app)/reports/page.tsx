import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  CalendarCheck,
  Clock,
  Download,
  HandCoins,
  Package,
  Receipt,
  Scale,
} from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { RANGES, getReport, resolveSelection, todayKey, type Report } from "@/lib/reports";
import { BUSINESS_NAME } from "@/lib/report-config";
import { executiveSummary } from "@/lib/report-summary";
import { peso2 } from "@/lib/format";
import { DatePicker } from "./date-picker";
import { PrintButton } from "./print-button";

const panel = "rounded-2xl border border-white/[0.07] bg-white/[0.02]";

const compact = (v: number) =>
  v >= 1_000_000
    ? `₱${+(v / 1_000_000).toFixed(1)}M`
    : v >= 1_000
      ? `₱${+(v / 1_000).toFixed(1)}k`
      : `₱${Math.round(v)}`;

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

const D = (key: string) => new Date(`${key}T00:00:00Z`);
const fmtDay = (key: string) =>
  D(key).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const fmtDayLong = (key: string) =>
  D(key).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const fmtWeekdayLong = (key: string) =>
  D(key).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
const fmtMonth = (key: string) =>
  D(`${key}-01`).toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
const hour12 = (h: number) => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;
const hourSpan = (h: number) => `${hour12(h)} – ${hour12((h + 1) % 24)}`;

function periodText(r: Report) {
  return r.startKey === r.endKey
    ? fmtWeekdayLong(r.startKey)
    : `${fmtDayLong(r.startKey)} – ${fmtDayLong(r.endKey)}`;
}

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function ReportsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ReportsSkeleton />}>
      <ReportsContent searchParams={searchParams} />
    </Suspense>
  );
}

function ReportsSkeleton() {
  return (
    <div className="mx-auto flex h-[calc(100dvh-3rem)] min-h-[620px] max-w-6xl flex-col rounded-3xl bg-[#0d0f14] p-6 ring-1 ring-white/[0.06]">
      <div className="h-8 w-40 animate-pulse rounded-lg bg-white/[0.06]" />
      <div className="mt-4 h-10 w-full max-w-md animate-pulse rounded-xl bg-white/[0.06]" />
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl bg-white/[0.04]" />
        ))}
      </div>
      <div className="mt-4 flex-1 animate-pulse rounded-2xl bg-white/[0.04]" />
    </div>
  );
}

async function ReportsContent({ searchParams }: { searchParams: SearchParams }) {
  await requireRole(["owner"]);
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : null);
  const sel = resolveSelection({ range: one("range"), from: one("from"), to: one("to") });

  let report: Report;
  try {
    report = await getReport(sel);
  } catch {
    return (
      <div className="mx-auto max-w-5xl rounded-3xl bg-[#0d0f14] p-6 font-sans text-neutral-100 ring-1 ring-white/[0.06]">
        <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
          Couldn&apos;t load the report. Please refresh the page.
        </p>
      </div>
    );
  }

  const utang = report.utang;

  const { kpi, granularity } = report;
  const isHour = granularity === "hour";
  const qs = sel.preset ? `range=${sel.preset}` : `from=${sel.from}&to=${sel.to}`;

  const bars =
    granularity === "hour"
      ? report.hours.map((h) => ({ label: hour12(h.hour), tip: hourSpan(h.hour), total: h.total, count: h.count }))
      : granularity === "day"
        ? report.days.map((d) => ({ label: fmtDay(d.key), tip: fmtDayLong(d.key), total: d.total, count: d.count }))
        : report.months.map((m) => ({ label: fmtMonth(m.key), tip: fmtMonth(m.key), total: m.total, count: m.count }));
  const max = niceMax(Math.max(0, ...bars.map((b) => b.total)));
  const step = Math.max(1, Math.ceil(bars.length / 8));
  const perDay = report.days.length > 0 ? kpi.count / report.days.length : 0;
  const top = report.topCustomers.slice(0, 6);

  const tiles = [
    {
      label: "Total sales",
      value: peso2.format(kpi.total),
      icon: Banknote,
      tone: "bg-orange-500/10 text-orange-400",
      note: isHour ? "for the day" : `${peso2.format(kpi.dailyAverage)} per day`,
    },
    {
      label: "Transactions",
      value: kpi.count.toLocaleString("en-US"),
      icon: Receipt,
      tone: "bg-sky-500/10 text-sky-400",
      note: isHour ? "sales recorded" : `${perDay.toFixed(1)} per day`,
    },
    {
      label: "Average sale",
      value: peso2.format(kpi.average),
      icon: Scale,
      tone: "bg-violet-500/10 text-violet-400",
      note: "per transaction",
    },
    isHour
      ? {
          label: "Busiest hour",
          value: kpi.busiestHour ? peso2.format(kpi.busiestHour.total) : "—",
          icon: Clock,
          tone: "bg-emerald-500/10 text-emerald-400",
          note: kpi.busiestHour ? hourSpan(kpi.busiestHour.hour) : "No sales yet",
        }
      : {
          label: "Best day",
          value: kpi.bestDay ? peso2.format(kpi.bestDay.total) : "—",
          icon: CalendarCheck,
          tone: "bg-emerald-500/10 text-emerald-400",
          note: kpi.bestDay ? fmtDayLong(kpi.bestDay.key) : "No sales yet",
        },
  ];
  const change =
    kpi.change === null
      ? null
      : {
          up: kpi.change >= 0,
          text: `${Math.abs(kpi.change * 100).toFixed(1)}% vs previous ${isHour ? "day" : "period"}`,
        };

  return (
    <>
      <div className="mx-auto flex h-[calc(100dvh-3rem)] min-h-[620px] max-w-6xl flex-col rounded-3xl bg-[#0d0f14] p-6 font-sans text-neutral-100 ring-1 ring-white/[0.06] print:hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight">Reports</h1>
            <p className="mt-0.5 text-sm text-neutral-400">{periodText(report)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/utang"
              className="inline-flex h-10 items-center rounded-xl bg-white/[0.06] px-4 text-sm font-medium text-neutral-100 transition hover:bg-white/10"
            >
              Utang
            </Link>
            <Link
              href={`/reports/daily?date=${sel.to}`}
              className="inline-flex h-10 items-center rounded-xl bg-white/[0.06] px-4 text-sm font-medium text-neutral-100 transition hover:bg-white/10"
            >
              Daily report
            </Link>
            <PrintButton />
            <a
              href={`/reports/export?${qs}`}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-neutral-950 transition hover:bg-orange-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
            >
              <Download className="size-4" aria-hidden="true" />
              Export to Excel
            </a>
          </div>
        </div>

        {/* Date controls */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Quick periods" className="flex flex-wrap gap-1 rounded-xl bg-white/[0.05] p-1">
            {RANGES.map((r) => (
              <Link
                key={r.key}
                href={`/reports?range=${r.key}`}
                aria-current={r.key === sel.preset ? "page" : undefined}
                className={`rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
                  r.key === sel.preset
                    ? "bg-white/10 text-white shadow-sm"
                    : "text-neutral-400 hover:text-neutral-100"
                }`}
              >
                {r.label}
              </Link>
            ))}
          </nav>
          <DatePicker from={sel.from} to={sel.to} max={todayKey()} />
        </div>

        {/* KPIs */}
        <div className="mt-4 grid shrink-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {tiles.map(({ label, value, icon: Icon, tone, note }, i) => (
            <div key={label} className={`${panel} p-4`}>
              <div className="flex items-center justify-between">
                <p className="text-sm text-neutral-400">{label}</p>
                <div className={`flex size-8 items-center justify-center rounded-lg ${tone}`}>
                  <Icon className="size-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-2 font-display text-2xl font-semibold tabular-nums tracking-tight">
                {value}
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                {i === 0 && change ? (
                  <span
                    className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium ${
                      change.up ? "bg-emerald-500/10 text-emerald-300" : "bg-red-500/10 text-red-300"
                    }`}
                  >
                    {change.up ? (
                      <ArrowUpRight className="size-3" aria-hidden="true" />
                    ) : (
                      <ArrowDownRight className="size-3" aria-hidden="true" />
                    )}
                    {change.text}
                  </span>
                ) : null}
                <span className="tabular-nums">{note}</span>
              </p>
            </div>
          ))}
        </div>

        {/* Chart + side panels */}
        <div className="mt-4 grid min-h-0 flex-1 gap-4 lg:grid-cols-[1fr_320px]">
          <section className={`${panel} flex min-h-0 flex-col p-5`}>
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-base font-semibold">
                {isHour ? "Sales by hour" : granularity === "day" ? "Daily sales" : "Monthly sales"}
              </h2>
              <p className="text-xs text-neutral-500">{report.label}</p>
            </div>

            {kpi.count === 0 ? (
              <div className="flex flex-1 items-center justify-center text-sm text-neutral-500">
                No sales in this period.
              </div>
            ) : (
              <div className="mt-4 flex min-h-0 flex-1">
                <div className="flex w-12 shrink-0 flex-col justify-between pb-6 pr-2 text-right text-[11px] tabular-nums text-neutral-500">
                  <span>{compact(max)}</span>
                  <span>{compact(max / 2)}</span>
                  <span>₱0</span>
                </div>
                <div className="relative min-w-0 flex-1">
                  <div className="pointer-events-none absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="h-px w-full bg-white/[0.06]" />
                    ))}
                  </div>
                  <div className="absolute inset-x-0 top-0 bottom-6 flex items-end gap-[3px]">
                    {bars.map((b, i) => (
                      <div key={i} className="group relative flex h-full flex-1 items-end">
                        <div
                          className="w-full rounded-t-[3px] bg-gradient-to-t from-orange-600/70 to-orange-400 transition group-hover:from-orange-500 group-hover:to-orange-300"
                          style={{
                            height: `${(b.total / max) * 100}%`,
                            minHeight: b.total > 0 ? 2 : 0,
                          }}
                        />
                        <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-lg border border-white/10 bg-[#171a21] px-2.5 py-1.5 text-xs shadow-xl group-hover:block">
                          <p className="text-neutral-400">{b.tip}</p>
                          <p className="font-semibold tabular-nums text-neutral-100">
                            {peso2.format(b.total)}
                          </p>
                          <p className="tabular-nums text-neutral-500">
                            {b.count} {b.count === 1 ? "sale" : "sales"}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="absolute inset-x-0 bottom-0 flex h-6 items-end gap-[3px]">
                    {bars.map((b, i) => (
                      <div key={i} className="relative h-full flex-1">
                        {i % step === 0 ? (
                          <span className="absolute left-1/2 top-1.5 -translate-x-1/2 whitespace-nowrap text-[11px] text-neutral-500">
                            {b.label}
                          </span>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>

          <div className="flex min-h-0 flex-col gap-4">
            <section className={`${panel} flex min-h-0 flex-1 flex-col p-5`}>
              <h2 className="font-display text-base font-semibold">Top customers</h2>
              {top.length === 0 ? (
                <p className="mt-4 text-sm text-neutral-500">No sales in this period.</p>
              ) : (
                <ul className="mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto">
                  {top.map((c, i) => (
                    <li key={`${c.name}-${i}`}>
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span className="min-w-0 truncate text-neutral-200">
                          <span className="mr-2 text-xs tabular-nums text-neutral-500">{i + 1}</span>
                          {c.name}
                        </span>
                        <span className="shrink-0 font-medium tabular-nums text-neutral-100">
                          {peso2.format(c.total)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className="h-full rounded-full bg-orange-500/80"
                          style={{ width: `${Math.max(2, c.share * 100)}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={`${panel} shrink-0 p-5`}>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold">Deposits held</h2>
                <div className="flex size-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
                  <Package className="size-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-2 font-display text-2xl font-semibold tabular-nums tracking-tight">
                {peso2.format(report.deposits.amount)}
              </p>
              <p className="mt-1 text-xs text-neutral-500">
                {report.deposits.count} {report.deposits.count === 1 ? "cylinder" : "cylinders"} out right now
              </p>
            </section>
            <section className={`${panel} shrink-0 p-5`}>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold">Utang collected</h2>
                <div className="flex size-8 items-center justify-center rounded-lg bg-sky-500/10 text-sky-400">
                  <HandCoins className="size-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-2 font-display text-2xl font-semibold tabular-nums tracking-tight">
                {peso2.format(utang.amount)}
              </p>
              <p className="mt-1 text-xs text-neutral-500">
                {utang.count} {utang.count === 1 ? "payment" : "payments"} · not counted as sales
              </p>
            </section>
          </div>
        </div>
      </div>

      <PrintSheet report={report} utang={utang} />

      {/* When printing, show only the report sheet (hides your sidebar and app shell). */}
      <style>{`
        @page {
          size: A4;
          margin: 16mm 14mm 18mm;
          @bottom-left { content: "Confidential – for internal use"; font: 8px Arial, sans-serif; color: #6b7280; }
          @bottom-right { content: "Page " counter(page) " of " counter(pages); font: 8px Arial, sans-serif; color: #6b7280; }
        }
        @media print {
          #print-area, #print-area * { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
          body * { visibility: hidden !important; }
          #print-area, #print-area * { visibility: visible !important; }
          #print-area { position: absolute; left: 0; top: 0; width: 100%; }
        }
      `}</style>
    </>
  );
}

/* ───────────── Printable, light-themed business report ───────────── */

function PrintSheet({ report, utang }: { report: Report; utang: { count: number; amount: number } }) {
  const { kpi, granularity } = report;
  const isHour = granularity === "hour";

  const h2 = "mt-6 border-b border-orange-600 pb-1 text-xs font-bold uppercase tracking-wide text-orange-700";
  const th =
    "bg-neutral-900 px-2.5 py-1.5 text-right text-[10px] font-semibold uppercase tracking-wide text-white first:text-left";
  const td = "border-b border-neutral-200 px-2.5 py-1.5 text-right tabular-nums first:text-left";
  const tr = "break-inside-avoid odd:bg-white even:bg-neutral-50";
  const totalRow = "break-inside-avoid border-t border-orange-600 bg-orange-50 font-bold";

  const rows: { label: string; count: number; total: number }[] =
    granularity === "hour"
      ? report.hours
          .filter((h) => h.count > 0)
          .map((h) => ({ label: hourSpan(h.hour), count: h.count, total: h.total }))
      : granularity === "day"
        ? report.days.map((d) => ({
            label: D(d.key).toLocaleDateString("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
              year: "numeric",
              timeZone: "UTC",
            }),
            count: d.count,
            total: d.total,
          }))
        : report.months.map((m) => ({
            label: D(`${m.key}-01`).toLocaleDateString("en-US", {
              month: "long",
              year: "numeric",
              timeZone: "UTC",
            }),
            count: m.count,
            total: m.total,
          }));

  const cards = [
    {
      label: "Total sales",
      value: peso2.format(kpi.total),
      sub:
        kpi.change === null
          ? "No sales in the previous period"
          : `${kpi.change >= 0 ? "▲" : "▼"} ${Math.abs(kpi.change * 100).toFixed(1)}% vs previous ${isHour ? "day" : "period"}`,
      subClass: kpi.change === null ? "" : kpi.change >= 0 ? "text-green-700 font-semibold" : "text-red-700 font-semibold",
    },
    { label: "Transactions", value: kpi.count.toLocaleString("en-US"), sub: isHour ? "Sales recorded" : `${(report.days.length ? kpi.count / report.days.length : 0).toFixed(1)} per day`, subClass: "" },
    { label: "Average sale", value: peso2.format(kpi.average), sub: "Per transaction", subClass: "" },
    isHour
      ? { label: "Busiest hour", value: kpi.busiestHour ? peso2.format(kpi.busiestHour.total) : "—", sub: kpi.busiestHour ? hourSpan(kpi.busiestHour.hour) : "–", subClass: "" }
      : { label: "Best day", value: kpi.bestDay ? peso2.format(kpi.bestDay.total) : "—", sub: kpi.bestDay ? fmtDayLong(kpi.bestDay.key) : "–", subClass: "" },
  ];

  const prepared = new Date(report.generatedAt).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  });

  return (
    <div id="print-area" className="hidden bg-white font-sans text-[11px] leading-snug text-neutral-900 print:block">
      {/* Title block */}
      <div className="bg-neutral-900 px-5 pb-4 pt-4 text-white">
        <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-orange-300">{BUSINESS_NAME}</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">SALES REPORT</h1>
        <p className="mt-1 text-xs text-neutral-300">
          {report.label} · {periodText(report)}
        </p>
      </div>
      <div className="h-1 bg-orange-600" />

      {/* Report details */}
      <dl className="mt-3 grid grid-cols-[auto_1fr_auto_1fr] gap-x-4 gap-y-1 border-b border-neutral-200 pb-3 text-[10px]">
        <dt className="text-neutral-500">Reporting period</dt>
        <dd className="col-span-3 font-semibold">{periodText(report)}</dd>
        <dt className="text-neutral-500">Report type</dt>
        <dd className="font-semibold">Sales summary</dd>
        <dt className="text-neutral-500">Prepared on</dt>
        <dd className="font-semibold">{prepared}</dd>
        <dt className="text-neutral-500">Currency</dt>
        <dd className="font-semibold">Philippine peso (₱)</dd>
        <dt className="text-neutral-500">Time zone</dt>
        <dd className="font-semibold">Asia/Manila</dd>
      </dl>

      {/* Executive summary */}
      <h2 className={h2}>Executive summary</h2>
      <p className="mt-2 text-[11.5px] leading-relaxed">{executiveSummary(report)}</p>

      {/* KPI strip */}
      <div className="mt-4 grid grid-cols-4 gap-2 break-inside-avoid">
        {cards.map((c) => (
          <div key={c.label} className="border-t-2 border-orange-600 bg-neutral-50 px-3 py-2">
            <p className="text-[8px] font-bold uppercase tracking-wide text-neutral-500">{c.label}</p>
            <p className="mt-1 text-base font-bold tabular-nums">{c.value}</p>
            <p className={`mt-0.5 text-[8px] text-neutral-500 ${c.subClass}`}>{c.sub}</p>
          </div>
        ))}
      </div>

      {/* 1. Sales table */}
      <h2 className={h2}>
        1. {isHour ? "Sales by hour" : granularity === "day" ? "Daily sales" : "Sales by month"}
      </h2>
      <table className="mt-2 w-full border-collapse">
        <thead>
          <tr>
            <th className={th}>{isHour ? "Hour" : granularity === "day" ? "Date" : "Month"}</th>
            <th className={th}>Transactions</th>
            <th className={th}>Sales</th>
            <th className={th}>Share</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className={tr}>
              <td className={td}>{r.label}</td>
              <td className={td}>{r.count}</td>
              <td className={td}>{peso2.format(r.total)}</td>
              <td className={td}>{kpi.total > 0 ? `${((r.total / kpi.total) * 100).toFixed(1)}%` : "–"}</td>
            </tr>
          ))}
          <tr className={totalRow}>
            <td className="px-2.5 py-1.5">Total</td>
            <td className="px-2.5 py-1.5 text-right tabular-nums">{kpi.count}</td>
            <td className="px-2.5 py-1.5 text-right tabular-nums">{peso2.format(kpi.total)}</td>
            <td className="px-2.5 py-1.5 text-right tabular-nums">{kpi.total > 0 ? "100.0%" : "–"}</td>
          </tr>
        </tbody>
      </table>

      {/* 2 + 3 */}
      <div className="break-inside-avoid">
        <h2 className={h2}>2. Top customers</h2>
        <table className="mt-2 w-full border-collapse">
          <thead>
            <tr>
              <th className={th}>Customer</th>
              <th className={th}>Transactions</th>
              <th className={th}>Sales</th>
              <th className={th}>Share</th>
            </tr>
          </thead>
          <tbody>
            {report.topCustomers.slice(0, 8).map((c, i) => (
              <tr key={`${c.name}-${i}`} className={tr}>
                <td className={td}>{c.name}</td>
                <td className={td}>{c.count}</td>
                <td className={td}>{peso2.format(c.total)}</td>
                <td className={td}>{(c.share * 100).toFixed(1)}%</td>
              </tr>
            ))}
            {report.topCustomers.length === 0 ? (
              <tr>
                <td className={`${td} italic text-neutral-500`} colSpan={4}>
                  No sales in this period.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <div className="break-inside-avoid">
        <h2 className={h2}>3. Cylinder deposits held (as of today)</h2>
        <table className="mt-2 w-full border-collapse">
          <thead>
            <tr>
              <th className={th}>Product</th>
              <th className={th}>Cylinders</th>
              <th className={th}>Deposit</th>
            </tr>
          </thead>
          <tbody>
            {report.deposits.byProduct.map((p) => (
              <tr key={p.name} className={tr}>
                <td className={td}>{p.name}</td>
                <td className={td}>{p.count}</td>
                <td className={td}>{peso2.format(p.amount)}</td>
              </tr>
            ))}
            {report.deposits.byProduct.length === 0 ? (
              <tr>
                <td className={`${td} italic text-neutral-500`} colSpan={3}>
                  No cylinders are currently held.
                </td>
              </tr>
            ) : (
              <tr className={totalRow}>
                <td className="px-2.5 py-1.5">Total</td>
                <td className="px-2.5 py-1.5 text-right tabular-nums">{report.deposits.count}</td>
                <td className="px-2.5 py-1.5 text-right tabular-nums">{peso2.format(report.deposits.amount)}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="break-inside-avoid">
        <h2 className={h2}>4. Utang collected</h2>
        <table className="mt-2 w-full border-collapse">
          <thead>
            <tr>
              <th className={th}>Item</th>
              <th className={th}>Payments</th>
              <th className={th}>Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr className={tr}>
              <td className={td}>Customer utang payments received (cash and GCash)</td>
              <td className={td}>{utang.count}</td>
              <td className={td}>{peso2.format(utang.amount)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Sign-off */}
      <div className="mt-10 grid grid-cols-2 gap-10 break-inside-avoid">
        {["Prepared by (name, signature, date)", "Reviewed by (name, signature, date)"].map((l) => (
          <div key={l}>
            <div className="h-9 border-b border-neutral-400" />
            <p className="mt-1 text-[9px] text-neutral-500">{l}</p>
          </div>
        ))}
      </div>

      <p className="mt-6 border-t border-neutral-200 pt-2 text-[9px] italic text-neutral-500">
        Notes: Utang collected is money received on earlier credit sales and is not included in total sales. Figures come from recorded sales and are grouped by Philippine calendar day. The previous
        period is the window of equal length immediately before the reporting period. Deposits show
        cylinders held at the time of printing and are not limited to the reporting period.
      </p>
    </div>
  );
}
