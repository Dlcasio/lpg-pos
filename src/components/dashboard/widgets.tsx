import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  ChevronRight,
  PackagePlus,
  ShoppingCart,
  Truck,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { CountUp } from "@/components/dashboard/count-up";
import { smoothPath } from "@/lib/chart-path";
import type {
  ActivityKind,
  DeliveryStatus,
  SampleActivity,
  SampleDelivery,
  SampleReceivable,
  SampleStock,
} from "@/lib/dashboard-sample";

const peso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
});

/** Animation delay helper: style={d(200)} */
export const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

/* ---------- Card shell ---------- */

export function Card({
  title,
  subtitle,
  action,
  children,
  className = "",
  delay = 0,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <section
      className={`gp-fade-up rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm shadow-neutral-900/[0.02] ${className}`}
      style={d(delay)}
    >
      <header className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-neutral-900">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-sm text-neutral-500">{subtitle}</p>
          )}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

export function ViewAll({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="group inline-flex shrink-0 items-center gap-0.5 text-sm font-medium text-orange-600 hover:text-orange-700"
    >
      View all
      <ChevronRight
        className="size-4 transition-transform group-hover:translate-x-0.5"
        aria-hidden="true"
      />
    </Link>
  );
}

/* ---------- KPI card ---------- */

const TONES = {
  orange: { chip: "bg-orange-50 text-orange-600", spark: "text-orange-500" },
  sky: { chip: "bg-sky-50 text-sky-600", spark: "text-sky-500" },
  amber: { chip: "bg-amber-50 text-amber-600", spark: "text-amber-500" },
  rose: { chip: "bg-rose-50 text-rose-600", spark: "text-rose-500" },
} as const;

function Delta({ value, invert = false }: { value: number; invert?: boolean }) {
  const up = value >= 0;
  const good = invert ? !up : up;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-medium ${
        good ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
      }`}
    >
      <Icon className="size-3" aria-hidden="true" />
      {Math.abs(value).toFixed(1)}%
    </span>
  );
}

function Sparkline({ values, className = "" }: { values: number[]; className?: string }) {
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const pts = values.map(
    (v, i) =>
      [(i / (values.length - 1)) * 100, 100 - ((v - min) / span) * 80 - 10] as [number, number],
  );
  const line = smoothPath(pts);
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className={`gp-reveal ${className}`}
      aria-hidden="true"
    >
      <path d={`${line} L 100,100 L 0,100 Z`} fill="currentColor" fillOpacity={0.1} />
      <path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function KpiCard({
  label,
  icon: Icon,
  tone,
  value,
  prefix,
  hint,
  delta,
  invertDelta,
  spark,
  delay = 0,
}: {
  label: string;
  icon: LucideIcon;
  tone: keyof typeof TONES;
  value: number;
  prefix?: string;
  hint: string;
  delta?: number | null;
  invertDelta?: boolean;
  spark: number[];
  delay?: number;
}) {
  const t = TONES[tone];
  return (
    <div
      className="gp-fade-up relative overflow-hidden rounded-2xl border border-neutral-200 bg-white p-5 transition duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-neutral-900/5"
      style={d(delay)}
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-neutral-500">{label}</p>
        <div className={`flex size-9 items-center justify-center rounded-lg ${t.chip}`}>
          <Icon className="size-4" aria-hidden="true" />
        </div>
      </div>

      <p className="mt-3 text-3xl font-semibold tracking-tight text-neutral-900">
        <CountUp value={value} prefix={prefix} />
      </p>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="space-y-1.5">
          {delta != null && <Delta value={delta} invert={invertDelta} />}
          <p className="text-xs text-neutral-400">{hint}</p>
        </div>
        <Sparkline values={spark} className={`h-10 w-24 shrink-0 ${t.spark}`} />
      </div>
    </div>
  );
}

/* ---------- Cylinder stock ---------- */

export function StockLevels({ items }: { items: SampleStock[] }) {
  return (
    <div>
      <ul className="space-y-5">
        {items.map((s, i) => {
          const low = s.full <= s.lowAt;
          const fullPct = Math.min(100, (s.full / s.capacity) * 100);
          const emptyPct = Math.min(100 - fullPct, (s.empty / s.capacity) * 100);
          return (
            <li key={s.name}>
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-neutral-800">{s.name}</span>
                {low ? (
                  <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
                    Low stock
                  </span>
                ) : (
                  <span className="text-xs text-neutral-400">
                    {s.full + s.empty} on hand
                  </span>
                )}
              </div>
              <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-neutral-100">
                <div
                  className={`gp-grow-x h-full ${low ? "bg-red-500" : "bg-orange-500"}`}
                  style={{ width: `${fullPct}%`, ...d(500 + i * 120) }}
                />
                <div
                  className="gp-grow-x h-full bg-neutral-300"
                  style={{ width: `${emptyPct}%`, ...d(600 + i * 120) }}
                />
              </div>
              <div className="mt-1.5 flex justify-between text-xs text-neutral-500">
                <span>{s.full} full</span>
                <span>{s.empty} empty</span>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-5 flex items-center gap-4 border-t border-neutral-100 pt-4 text-xs text-neutral-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-orange-500" /> Full
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-neutral-300" /> Empty
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-red-500" /> Low
        </span>
      </div>
    </div>
  );
}

/* ---------- Deliveries ---------- */

const STATUS: Record<DeliveryStatus, { label: string; chip: string; dot: string }> = {
  pending: { label: "Unassigned", chip: "bg-neutral-100 text-neutral-600", dot: "bg-neutral-400" },
  assigned: { label: "Assigned", chip: "bg-sky-50 text-sky-700", dot: "bg-sky-500" },
  on_the_way: { label: "On the way", chip: "bg-orange-50 text-orange-700", dot: "bg-orange-500" },
  delivered: { label: "Delivered", chip: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
};

export function DeliveryList({ items }: { items: SampleDelivery[] }) {
  return (
    <ul className="-mx-2 divide-y divide-neutral-100">
      {items.map((x, i) => {
        const s = STATUS[x.status];
        return (
          <li
            key={x.id}
            className="gp-fade-up flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-neutral-50"
            style={d(600 + i * 70)}
          >
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-sm font-semibold text-neutral-600">
              {x.customer.charAt(0)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-neutral-900">
                {x.customer}
              </p>
              <p className="truncate text-xs text-neutral-500">
                {x.items} · {x.area} · {x.rider ? `Rider ${x.rider}` : "No rider yet"}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${s.chip}`}
              >
                {x.status === "on_the_way" ? (
                  <span className="relative flex size-2">
                    <span className={`gp-ping absolute inset-0 rounded-full ${s.dot} opacity-60`} />
                    <span className={`relative size-2 rounded-full ${s.dot}`} />
                  </span>
                ) : (
                  <span className={`size-2 rounded-full ${s.dot}`} />
                )}
                {s.label}
              </span>
              <span className="text-xs text-neutral-400">{x.time}</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/* ---------- Unpaid balances ---------- */

export function ReceivablesList({ items }: { items: SampleReceivable[] }) {
  const max = Math.max(...items.map((x) => x.balance));
  return (
    <ul className="space-y-4">
      {items.map((x, i) => {
        const age =
          x.days >= 14
            ? "bg-red-50 text-red-700"
            : x.days >= 7
              ? "bg-amber-50 text-amber-700"
              : "bg-neutral-100 text-neutral-600";
        return (
          <li key={x.customer}>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate font-medium text-neutral-800">{x.customer}</span>
              <span className="shrink-0 font-semibold tabular-nums text-neutral-900">
                {peso.format(x.balance)}
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-100">
              <div
                className="gp-grow-x h-full rounded-full bg-orange-500"
                style={{ width: `${(x.balance / max) * 100}%`, ...d(700 + i * 120) }}
              />
            </div>
            <span className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${age}`}>
              {x.days} days outstanding
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/* ---------- Activity ---------- */

const KIND: Record<ActivityKind, { icon: LucideIcon; tone: string }> = {
  sale: { icon: ShoppingCart, tone: "bg-orange-50 text-orange-600" },
  payment: { icon: Banknote, tone: "bg-emerald-50 text-emerald-600" },
  delivery: { icon: Truck, tone: "bg-sky-50 text-sky-600" },
  stock: { icon: PackagePlus, tone: "bg-amber-50 text-amber-600" },
  customer: { icon: UserPlus, tone: "bg-violet-50 text-violet-600" },
};

export function ActivityFeed({ items }: { items: SampleActivity[] }) {
  return (
    <ul className="grid gap-x-8 md:grid-cols-2">
      {items.map((a, i) => {
        const { icon: Icon, tone } = KIND[a.kind];
        return (
          <li
            key={`${a.title}-${i}`}
            className="gp-fade-up flex items-center gap-3 border-b border-neutral-100 py-3 last:border-0 md:[&:nth-last-child(2)]:border-0"
            style={d(700 + i * 70)}
          >
            <div className={`flex size-9 shrink-0 items-center justify-center rounded-full ${tone}`}>
              <Icon className="size-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-neutral-900">{a.title}</p>
              <p className="truncate text-xs text-neutral-500">{a.detail}</p>
            </div>
            <span className="shrink-0 text-xs text-neutral-400">{a.when}</span>
          </li>
        );
      })}
    </ul>
  );
}