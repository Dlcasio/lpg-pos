"use client";

import { useState, type CSSProperties, type PointerEvent } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { CountUp } from "@/components/dashboard/count-up";
import { smoothPath } from "@/lib/chart-path";

const RANGES = { "7D": 7, "30D": 30 } as const;
type Range = keyof typeof RANGES;

const peso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
});

function niceMax(v: number) {
  const half = 10 ** Math.floor(Math.log10(v)) / 2;
  return Math.ceil(v / half) * half;
}

function short(v: number) {
  return v >= 1000 ? `₱${+(v / 1000).toFixed(1)}k` : `₱${v}`;
}

export function SalesChart({
  labels,
  values,
  className = "",
}: {
  labels: string[];
  values: number[];
  className?: string;
}) {
  const [range, setRange] = useState<Range>("7D");
  const [hover, setHover] = useState<number | null>(null);

  const n = RANGES[range];
  const cur = values.slice(-n);
  const prev = values.slice(-2 * n, -n);
  const curLabels = labels.slice(-n);

  const total = cur.reduce((a, b) => a + b, 0);
  const prevTotal = prev.reduce((a, b) => a + b, 0);
  const delta = prevTotal ? ((total - prevTotal) / prevTotal) * 100 : 0;
  const avg = Math.round(total / n);
  const best = Math.max(...cur);
  const bestIdx = cur.indexOf(best);

  const max = niceMax(best);
  const xOf = (i: number) => (i / (n - 1)) * 100;
  const yOf = (v: number) => (1 - v / max) * 100;

  const pts = cur.map((v, i) => [xOf(i), yOf(v)] as [number, number]);
  const line = smoothPath(pts);
  const area = `${line} L 100,100 L 0,100 Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const labelEvery = n <= 7 ? 1 : 5;
  const up = delta >= 0;
  const DeltaIcon = up ? ArrowUpRight : ArrowDownRight;

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - r.left) / r.width;
    setHover(Math.max(0, Math.min(n - 1, Math.round(ratio * (n - 1)))));
  };

  const pick = (r: Range) => {
    setRange(r);
    setHover(null);
  };

  const tipLeft = hover === null ? 0 : Math.max(14, Math.min(86, xOf(hover)));

  return (
    <section
      className={`gp-fade-up rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm shadow-neutral-900/[0.02] ${className}`}
      style={{ "--d": "400ms" } as CSSProperties}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-neutral-900">
            Sales overview
          </h2>
          <p className="mt-0.5 text-sm text-neutral-500">
            Daily revenue, last {n} days
          </p>
        </div>
        <div role="tablist" aria-label="Date range" className="inline-flex rounded-lg bg-neutral-100 p-1">
          {(Object.keys(RANGES) as Range[]).map((r) => (
            <button
              key={r}
              role="tab"
              aria-selected={range === r}
              onClick={() => pick(r)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                range === r
                  ? "bg-white text-neutral-900 shadow-sm"
                  : "text-neutral-500 hover:text-neutral-800"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </header>

      <div className="mt-5 grid grid-cols-3 gap-4">
        <div>
          <p className="text-xs font-medium text-neutral-500">Total</p>
          <p className="mt-1 text-xl font-semibold tracking-tight text-neutral-900 sm:text-2xl">
            <CountUp key={range} value={total} prefix="₱" />
          </p>
          <span
            className={`mt-1 inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-medium ${
              up ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
            }`}
          >
            <DeltaIcon className="size-3" aria-hidden="true" />
            {Math.abs(delta).toFixed(1)}%
          </span>
        </div>
        <div>
          <p className="text-xs font-medium text-neutral-500">Daily average</p>
          <p className="mt-1 text-xl font-semibold tracking-tight text-neutral-900 sm:text-2xl">
            {peso.format(avg)}
          </p>
          <p className="mt-1 text-xs text-neutral-400">vs previous {n} days</p>
        </div>
        <div>
          <p className="text-xs font-medium text-neutral-500">Best day</p>
          <p className="mt-1 text-xl font-semibold tracking-tight text-neutral-900 sm:text-2xl">
            {peso.format(best)}
          </p>
          <p className="mt-1 text-xs text-neutral-400">{curLabels[bestIdx]}</p>
        </div>
      </div>

      <div className="relative mt-6 pb-7 pl-12 pr-2">
        <div
          className="relative h-56 touch-none"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {/* y-axis labels */}
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute right-full mr-2 -translate-y-1/2 text-xs tabular-nums text-neutral-400"
              style={{ top: `${yOf(t)}%` }}
            >
              {short(t)}
            </span>
          ))}

          {/* gridlines */}
          <svg
            className="absolute inset-0 size-full text-neutral-200"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {ticks.map((t) => (
              <line
                key={t}
                x1="0"
                x2="100"
                y1={yOf(t)}
                y2={yOf(t)}
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray="3 4"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>

          {/* area + line (re-animates when the range changes) */}
          <svg
            key={range}
            className="gp-reveal absolute inset-0 size-full text-orange-500"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            role="img"
            aria-label={`Sales for the last ${n} days totalling ${peso.format(total)}`}
          >
            <defs>
              <linearGradient id="gp-sales-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="currentColor" stopOpacity="0.25" />
                <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={area} fill="url(#gp-sales-fill)" />
            <path
              d={line}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {/* x-axis labels */}
          {curLabels.map((l, i) =>
            (n - 1 - i) % labelEvery === 0 ? (
              <span
                key={`${l}-${i}`}
                className="absolute top-full mt-2 -translate-x-1/2 whitespace-nowrap text-xs text-neutral-400"
                style={{ left: `${xOf(i)}%` }}
              >
                {l}
              </span>
            ) : null,
          )}

          {/* hover marker + tooltip */}
          {hover !== null && (
            <>
              <div
                className="pointer-events-none absolute inset-y-0 w-px bg-neutral-300"
                style={{ left: `${xOf(hover)}%` }}
              />
              <div
                className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-orange-500 shadow"
                style={{ left: `${xOf(hover)}%`, top: `${yOf(cur[hover])}%` }}
              />
              <div
                className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg bg-neutral-900 px-3 py-2 text-xs text-white shadow-lg"
                style={{
                  left: `${tipLeft}%`,
                  top: `${Math.max(0, yOf(cur[hover]) - 6)}%`,
                  transform: "translate(-50%, -100%)",
                }}
              >
                <p className="text-neutral-400">{curLabels[hover]}</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums">
                  {peso.format(cur[hover])}
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}