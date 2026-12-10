"use client";

import { useActionState, useMemo, useState } from "react";
import { AlertCircle, Check, Loader2, Search } from "lucide-react";
import { refundDeposit, type RefundState } from "./actions";
import { peso2 } from "@/lib/format";

export type DepositRowData = {
  id: string;
  customerName: string;
  phone: string | null;
  productName: string;
  amount: number;
  days: number;
};

const HEADING = "[font-family:var(--font-display)]";
const INPUT =
  "h-10 w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 text-sm text-neutral-100 outline-none transition placeholder:text-neutral-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 [color-scheme:dark]";

export function DepositList({ rows }: { rows: DepositRowData[] }) {
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? rows.filter((r) => r.customerName.toLowerCase().includes(q)) : rows;
  }, [rows, query]);

  const totalHeld = rows.reduce((s, r) => s + r.amount, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-800 bg-neutral-900/60 px-5 py-4">
        <div>
          <p className="text-xs text-neutral-500">Total held</p>
          <p className={`${HEADING} text-2xl font-semibold tabular-nums text-white`}>
            {peso2.format(totalHeld)}
          </p>
        </div>
        <p className="text-sm text-neutral-400">
          {rows.length} {rows.length === 1 ? "cylinder" : "cylinders"} out
        </p>
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-500"
          aria-hidden="true"
        />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search customer"
          aria-label="Search customer"
          className={`${INPUT} pl-9`}
        />
      </div>

      {visible.length === 0 ? (
        <p className="rounded-xl border border-dashed border-neutral-700 py-8 text-center text-sm text-neutral-500">
          No customer matches.
        </p>
      ) : (
        <ul className="space-y-3">
          {visible.map((r) => (
            <DepositRow key={r.id} row={r} />
          ))}
        </ul>
      )}
    </div>
  );
}

function DepositRow({ row }: { row: DepositRowData }) {
  const [refund, setRefund] = useState(String(row.amount));
  const [confirming, setConfirming] = useState(false);
  const [state, formAction, pending] = useActionState<RefundState, FormData>(refundDeposit, {
    error: null,
    done: null,
  });

  const refundNum = Number(refund);
  const valid = refund !== "" && Number.isFinite(refundNum) && refundNum >= 0 && refundNum <= row.amount;

  return (
    <li className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{row.customerName}</p>
          <p className="truncate text-xs text-neutral-500">
            {[row.phone, row.productName].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-sm font-semibold tabular-nums text-white">{peso2.format(row.amount)}</p>
          <p className="text-xs text-neutral-500">
            {row.days === 0 ? "Today" : `${row.days} ${row.days === 1 ? "day" : "days"}`}
          </p>
        </div>
      </div>

      <form action={formAction} className="mt-3 flex flex-wrap items-center gap-2">
        <input type="hidden" name="depositId" value={row.id} />
        <div className="relative w-32">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-neutral-500">
            ₱
          </span>
          <input
            name="refund"
            inputMode="decimal"
            value={refund}
            onChange={(e) => {
              setRefund(e.target.value.replace(/[^0-9.]/g, ""));
              setConfirming(false);
            }}
            aria-label={`Refund amount for ${row.customerName}`}
            className={`${INPUT} pl-7 tabular-nums`}
          />
        </div>

        {!confirming ? (
          <button
            type="button"
            disabled={!valid}
            onClick={() => setConfirming(true)}
            className="h-10 rounded-lg border border-orange-500/40 px-4 text-sm font-semibold text-orange-300 transition hover:bg-orange-500/10 disabled:cursor-not-allowed disabled:border-neutral-800 disabled:text-neutral-600"
          >
            Return &amp; refund
          </button>
        ) : (
          <>
            <button
              type="submit"
              disabled={!valid || pending}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-400 disabled:bg-neutral-800 disabled:text-neutral-500"
            >
              {pending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Saving…
                </>
              ) : (
                <>Confirm {peso2.format(valid ? refundNum : 0)}</>
              )}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="h-10 rounded-lg px-3 text-sm text-neutral-400 transition hover:text-white"
            >
              Cancel
            </button>
          </>
        )}
      </form>

      {state.error && (
        <p role="alert" className="mt-3 flex items-start gap-2 text-sm text-red-300">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {state.error}
        </p>
      )}
      {state.done && !state.error && (
        <p className="mt-3 flex items-center gap-2 text-sm text-emerald-300">
          <Check className="size-4 shrink-0" aria-hidden="true" />
          {state.done}
        </p>
      )}
    </li>
  );
}