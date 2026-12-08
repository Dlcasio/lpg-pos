"use client";

import { useActionState } from "react";
import { ENTRY_KINDS } from "@/lib/cash-entry-kinds";
import { addCashEntry, type EntryState } from "./actions";

const initial: EntryState = { error: null };

const field =
  "h-10 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-neutral-100 outline-none " +
  "placeholder:text-neutral-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20";

export function CashEntryForm({ date }: { date: string }) {
  const [state, formAction, pending] = useActionState(addCashEntry, initial);

  return (
    <form action={formAction} className="mt-3 flex flex-wrap items-end gap-2">
      <input type="hidden" name="date" value={date} />
      <label className="flex flex-col gap-1 text-xs text-neutral-400">
        Type
        <select name="kind" className={field} defaultValue="expense">
          {ENTRY_KINDS.map((k) => (
            <option key={k.value} value={k.value} className="bg-[#171a21]">
              {k.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs text-neutral-400">
        Amount (₱)
        <input name="amount" type="number" step="0.01" min="0" required inputMode="decimal" className={`${field} w-32`} />
      </label>
      <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs text-neutral-400">
        Note (optional)
        <input name="note" type="text" maxLength={200} placeholder="e.g. LPG plant payment" className={field} />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="h-10 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-neutral-950 transition hover:bg-orange-400 disabled:opacity-60"
      >
        {pending ? "Saving..." : "Add entry"}
      </button>
      {state.error ? (
        <p role="alert" className="w-full text-sm text-red-300">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}