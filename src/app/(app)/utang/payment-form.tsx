"use client";

import { useActionState } from "react";
import { receivePayment, type PayState } from "./actions";

const initial: PayState = { error: null };

const field =
  "h-10 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-neutral-100 outline-none " +
  "placeholder:text-neutral-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20";

export function PaymentForm({ customerId, balance }: { customerId: string; balance: number }) {
  const [state, formAction, pending] = useActionState(receivePayment, initial);

  return (
    <form action={formAction} className="mt-3 flex flex-wrap items-center gap-2">
      <input type="hidden" name="customer" value={customerId} />
      <input
        name="amount"
        type="number"
        inputMode="decimal"
        step="0.01"
        min="0.01"
        max={balance}
        required
        placeholder="Amount (₱)"
        aria-label="Payment amount"
        className={`${field} w-36`}
      />
      <select name="method" defaultValue="cash" aria-label="Payment method" className={field}>
        <option value="cash" className="bg-[#171a21]">
          Cash
        </option>
        <option value="gcash" className="bg-[#171a21]">
          GCash
        </option>
      </select>
      <input name="reference" type="text" maxLength={100} placeholder="Note (optional)" className={`${field} min-w-40 flex-1`} />
      <button
        type="submit"
        disabled={pending}
        className="h-10 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-neutral-950 transition hover:bg-orange-400 disabled:opacity-60"
      >
        {pending ? "Saving..." : "Receive payment"}
      </button>
      {state.error ? (
        <p role="alert" className="w-full text-sm text-red-300">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
