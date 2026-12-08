import { Suspense } from "react";
import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { resolveSelection, todayKey } from "@/lib/reports";
import { SIZES, getDailyReport, type DailyReport, type InvRow } from "@/lib/daily-sheet";
import { ENTRY_KINDS } from "@/lib/cash-entry-kinds";
import { BUSINESS_NAME } from "@/lib/report-config";
import { PrintButton } from "../print-button";
import { CashEntryForm } from "./cash-entry-form";
import { deleteCashEntry } from "./actions";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const n2 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = (v: number, dash = false) => (v ? n2.format(v) : dash ? "-" : "");
const qty = (v: number) => (v ? String(v) : "");
const longDate = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });
const shiftDay = (day: string, by: number) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
};

// Paper-form look: plain black grid on white
const PAD_TO = 38; // blank ruled rows so the sheet fills the page like the paper
const hc = "border border-black px-0.5 py-0.5 text-center text-[9px] font-bold uppercase leading-tight";
const c = "border border-black px-1 text-[10px] leading-5";
const cNum = `${c} text-right tabular-nums`;
const cCtr = `${c} text-center tabular-nums`;

export default function DailyReportPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<DailySkeleton />}>
      <DailyContent searchParams={searchParams} />
    </Suspense>
  );
}

function DailySkeleton() {
  return (
    <div className="mx-auto max-w-6xl rounded-3xl bg-[#0d0f14] p-6 ring-1 ring-white/[0.06]">
      <div className="h-8 w-48 animate-pulse rounded-lg bg-white/[0.06]" />
      <div className="mt-4 h-[480px] animate-pulse rounded-2xl bg-white/[0.04]" />
    </div>
  );
}

async function DailyContent({ searchParams }: { searchParams: SearchParams }) {
  await requireRole(["owner"]);
  const sp = await searchParams;
  const raw = typeof sp.date === "string" ? sp.date : null;
  const day = resolveSelection({ range: "today", from: raw }).from;

  let report: DailyReport;
  try {
    report = await getDailyReport(day);
  } catch {
    return (
      <div className="mx-auto max-w-5xl rounded-3xl bg-[#0d0f14] p-6 text-neutral-100 ring-1 ring-white/[0.06]">
        <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
          Couldn&apos;t load the daily report. Please refresh the page.
        </p>
      </div>
    );
  }

  const today = todayKey();
  const kindLabel = (k: string) => ENTRY_KINDS.find((e) => e.value === k)?.label ?? k;

  return (
    <>
      <div className="mx-auto max-w-6xl rounded-3xl bg-[#0d0f14] p-6 font-sans text-neutral-100 ring-1 ring-white/[0.06]">
        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight">Daily report</h1>
            <p className="mt-0.5 text-sm text-neutral-400">Transaction record and inventory, as on your paper forms</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/reports"
              className="inline-flex h-10 items-center rounded-xl bg-white/[0.06] px-4 text-sm font-medium text-neutral-100 transition hover:bg-white/10"
            >
              Back to reports
            </Link>
            <PrintButton />
            <a
              href={`/reports/daily/export?date=${day}`}
              className="inline-flex h-10 items-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-neutral-950 transition hover:bg-orange-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
            >
              Export to Excel
            </a>
          </div>
        </div>

        <form method="get" className="mt-4 flex flex-wrap items-center gap-2 print:hidden">
          <Link
            href={`/reports/daily?date=${shiftDay(day, -1)}`}
            className="inline-flex h-10 items-center rounded-xl bg-white/[0.06] px-3 text-sm hover:bg-white/10"
            aria-label="Previous day"
          >
            ←
          </Link>
          <input
            type="date"
            name="date"
            defaultValue={day}
            max={today}
            className="h-10 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-neutral-100 [color-scheme:dark]"
          />
          <button type="submit" className="h-10 rounded-xl bg-white/[0.06] px-4 text-sm font-medium hover:bg-white/10">
            Go
          </button>
          {day < today ? (
            <Link
              href={`/reports/daily?date=${shiftDay(day, 1)}`}
              className="inline-flex h-10 items-center rounded-xl bg-white/[0.06] px-3 text-sm hover:bg-white/10"
              aria-label="Next day"
            >
              →
            </Link>
          ) : null}
        </form>

        {/* The two paper forms */}
        <div id="daily-sheet" className="mt-4 overflow-x-auto rounded-2xl bg-white text-black">
          <TransactionSheet r={report} />
          <div className="print:break-before-page">
            <InventorySheet r={report} />
          </div>
        </div>

        {/* Cash entries */}
        <section className="mt-6 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 print:hidden">
          <h2 className="font-display text-base font-semibold">Cash entries for {longDate(day)}</h2>
          <p className="mt-1 text-xs text-neutral-500">
            Expenses, deposits, purchases, charcoal and capital feed the peso summary. Set a starting balance once
            (dated the first day you use this report) so &quot;previous balance&quot; carries forward by itself.
          </p>
          {report.entries.length > 0 ? (
            <ul className="mt-3 divide-y divide-white/[0.06]">
              {report.entries.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0 truncate">
                    <span className="text-neutral-200">{kindLabel(e.kind)}</span>
                    {e.note ? <span className="ml-2 text-neutral-500">{e.note}</span> : null}
                  </span>
                  <span className="flex shrink-0 items-center gap-3">
                    <span className="font-medium tabular-nums">{n2.format(e.amount)}</span>
                    <form action={deleteCashEntry}>
                      <input type="hidden" name="id" value={e.id} />
                      <button type="submit" className="text-xs text-red-300 hover:text-red-200">
                        Delete
                      </button>
                    </form>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-neutral-500">No entries for this day yet.</p>
          )}
          <CashEntryForm date={day} />
        </section>
      </div>

      <style>{`
        @page { size: A4 portrait; margin: 8mm; }
        @media print {
          #daily-sheet, #daily-sheet * { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
          body * { visibility: hidden !important; }
          #daily-sheet, #daily-sheet * { visibility: visible !important; }
          #daily-sheet { position: absolute; left: 0; top: 0; width: 100%; margin: 0; border-radius: 0; overflow: visible; }
        }
      `}</style>
    </>
  );
}

/* ───────────── Form 1: Daily Transaction Record ───────────── */

function TransactionSheet({ r }: { r: DailyReport }) {
  const sizes = SIZES.map(String);
  const pad = Math.max(0, PAD_TO - r.rows.length);

  return (
    <section className="min-w-[780px] p-4">
      <div className="text-center leading-snug">
        <p className="text-[13px] font-bold">{BUSINESS_NAME}</p>
        <p className="text-[12px] font-semibold">DAILY TRANSACTION RECORD</p>
        <p className="text-[12px] font-bold">DATE: {longDate(r.day)}</p>
      </div>

      <table className="mt-2 w-full table-fixed border-collapse">
        <colgroup>
          <col style={{ width: "17%" }} />
          {sizes.map((s) => (
            <col key={s} style={{ width: "4.5%" }} />
          ))}
          <col style={{ width: "7%" }} />
          <col style={{ width: "8%" }} />
          <col style={{ width: "9.5%" }} />
          <col style={{ width: "8.5%" }} />
          <col style={{ width: "8%" }} />
          <col style={{ width: "8.5%" }} />
          <col style={{ width: "4.5%" }} />
          <col style={{ width: "5.5%" }} />
          <col style={{ width: "5.5%" }} />
        </colgroup>
        <thead>
          <tr>
            <th rowSpan={2} className={`${hc} text-left align-bottom`}>
              Customer&apos;s name
            </th>
            <th colSpan={6} className={hc}>Item(s) quantity</th>
            <th colSpan={4} className={hc}>Amount peso</th>
            <th colSpan={3} className={hc}>Remarks</th>
          </tr>
          <tr>
            {sizes.map((s) => (
              <th key={s} className={hc}>{s}kg</th>
            ))}
            <th className={hc}>B.New (kg)</th>
            <th className={hc}>Accessories</th>
            <th className={hc}>Cash sales</th>
            <th className={`${hc} bg-sky-200`}>GCash</th>
            <th className={`${hc} text-red-600`}>A/R</th>
            <th className={`${hc} text-red-600`}>A/R payment</th>
            <th className={hc}>B.C (kg)</th>
            <th className={hc}>R.C (kg)</th>
            <th className={hc}>Notes</th>
          </tr>
        </thead>
        <tbody>
          {r.rows.map((row) => (
            <tr key={row.key} className="break-inside-avoid">
              <td className={`${c} truncate`}>{row.name}</td>
              {sizes.map((s) => (
                <td key={s} className={cCtr}>{qty(row.qty[s] ?? 0)}</td>
              ))}
              <td className={cCtr}>{row.brandNew}</td>
              <td className={c}>{row.accessories}</td>
              <td className={cNum}>{money(row.cash, true)}</td>
              <td className={cNum}>{money(row.gcash)}</td>
              <td className={cNum}>{money(row.ar)}</td>
              <td className={cNum}>{money(row.arPayment)}</td>
              <td className={cCtr}>{row.bc}</td>
              <td className={cCtr}>{row.rc}</td>
              <td className={c}>{row.notes}</td>
            </tr>
          ))}
          {Array.from({ length: pad }, (_, i) => (
            <tr key={`pad-${i}`} className="break-inside-avoid">
              {Array.from({ length: 14 }, (_, j) => (
                <td key={j} className={c}>
                  &nbsp;
                </td>
              ))}
            </tr>
          ))}
          <tr className="break-inside-avoid font-bold">
            <td className={c}>TOTAL</td>
            {sizes.map((s) => (
              <td key={s} className={cCtr}>{r.totals.qty[s] ?? 0}</td>
            ))}
            <td className={c} />
            <td className={c} />
            <td className={cNum}>{money(r.totals.cash, true)}</td>
            <td className={cNum}>{money(r.totals.gcash, true)}</td>
            <td className={cNum}>{money(r.totals.ar, true)}</td>
            <td className={cNum}>{money(r.totals.arPayment, true)}</td>
            <td className={c} />
            <td className={c} />
            <td className={c} />
          </tr>
        </tbody>
      </table>
    </section>
  );
}

/* ───────────── Form 2: Inventory & Peso Sales Report ───────────── */

function InventorySheet({ r }: { r: DailyReport }) {
  const cash = r.cash;
  const all = [...r.cylinders, ...r.accessories];
  const showAdj = all.some((x) => x.adjust !== 0);
  const cols = showAdj ? 11 : 10;
  const colW = `${(78 / (cols - 1)).toFixed(2)}%`;

  const lines: { label: string; value: number }[] = [
    { label: "PREVIOUS BALANCE", value: cash.previous },
    { label: "CASH SALES", value: cash.cashSales },
    { label: "A/R PAYMENT (+)", value: cash.arPayment },
    { label: "ADD'L CAPITAL (+)", value: cash.capital },
    { label: "EXPENSES (-)", value: cash.expenses },
    { label: "DEPOSITS (-)", value: cash.deposits },
    { label: "CYLINDER & ACCESSORIES PURCHASES", value: cash.purchases },
    { label: "CHARCOAL PURCHASES (-)", value: cash.charcoal },
  ];

  const row = (x: InvRow, shade: boolean) => (
    <tr key={x.label} className={`break-inside-avoid ${shade ? "bg-[#f8cbad]" : ""}`}>
      <td className={`${c} font-semibold`}>{x.label}</td>
      <td className={cCtr}>{x.beginning}</td>
      <td className={cCtr}>{qty(x.sales)}</td>
      <td className={cCtr}>{qty(x.brandNew)}</td>
      <td className={cCtr}>{qty(x.borrowed)}</td>
      <td className={cCtr}>{qty(x.returned)}</td>
      <td className={cCtr}>{qty(x.purchases)}</td>
      <td className={cCtr}>{qty(x.refill)}</td>
      <td className={cCtr} />
      {showAdj ? (
        <td className={cCtr}>{x.adjust ? (x.adjust > 0 ? `+${x.adjust}` : x.adjust) : ""}</td>
      ) : null}
      <td className={`${cCtr} font-bold`}>{x.ending}</td>
    </tr>
  );

  return (
    <section className="min-w-[780px] p-4">
      <div className="text-center leading-snug">
        <p className="text-[13px] font-bold">{BUSINESS_NAME}</p>
        <p className="text-[12px] font-semibold">LPG CYLINDERS, ACCESSORIES INVENTORY &amp; PESO SALES REPORT</p>
      </div>
      <p className="mt-1 text-right text-[12px] font-bold">
        DATE: <span className="ml-3">{longDate(r.day)}</span>
      </p>

      <table className="mt-1 w-full table-fixed border-collapse">
        <colgroup>
          <col style={{ width: "22%" }} />
          {Array.from({ length: cols - 1 }, (_, i) => (
            <col key={i} style={{ width: colW }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th className={`${hc} text-left`} />
            <th className={hc}>Beginning inventory</th>
            <th className={hc}>Qty. sales</th>
            <th className={hc}>Brand new</th>
            <th className={hc}>Borrowed cylinder</th>
            <th className={hc}>Returned cylinder</th>
            <th className={hc}>Purchases</th>
            <th className={hc}>Plant refill</th>
            <th className={hc}>Swapping</th>
            {showAdj ? <th className={hc}>Adjust.</th> : null}
            <th className={hc}>Ending inventory</th>
          </tr>
        </thead>
        <tbody>
          {r.cylinders.map((x) => row(x, x.filled))}
          {r.cylinders.length === 0 ? (
            <tr>
              <td className={`${c} italic`} colSpan={cols}>
                No cylinder products yet.
              </td>
            </tr>
          ) : null}

          <tr>
            <td className={`${c} font-bold`} colSpan={cols}>
              ACCESSORIES
            </td>
          </tr>
          {r.accessories.map((x) => row(x, false))}
          {r.accessories.length === 0 ? (
            <tr>
              <td className={`${c} italic`} colSpan={cols}>
                No accessory products yet.
              </td>
            </tr>
          ) : null}

          {lines.map((l) => (
            <tr key={l.label} className="break-inside-avoid">
              <td colSpan={cols - 1} className={`${c} text-center`}>
                {l.label}
              </td>
              <td className={cNum}>{money(l.value, true)}</td>
            </tr>
          ))}
          <tr className="break-inside-avoid font-bold">
            <td colSpan={cols - 1} className={c}>
              TOTAL
            </td>
            <td className={cNum}>{n2.format(cash.total)}</td>
          </tr>
        </tbody>
      </table>
    </section>
  );
}
