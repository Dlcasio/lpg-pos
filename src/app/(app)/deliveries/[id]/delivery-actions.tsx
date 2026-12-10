"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { peso } from "@/lib/deliveries";
import {
  cancelDelivery,
  confirmPayment,
  dispatchDelivery,
  markDelivered,
} from "../actions";

const initial = { error: null as string | null };

const inputClass =
  "h-11 w-full rounded-xl border border-neutral-200 bg-white px-4 text-base " +
  "outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20";

function Err({ message }: { message: string | null }) {
  return message ? (
    <p role="alert" className="text-sm text-red-600">
      {message}
    </p>
  ) : null;
}

const primaryBtn =
  "h-11 w-full rounded-xl bg-orange-600 text-base text-white hover:bg-orange-700";

export type ExchangeLine = { lineNo: number; name: string; quantity: number };
export type OwedTank = { name: string; qty: number };

// ---------------- Send out ----------------
export function DispatchForm({
  id,
  riders,
}: {
  id: string;
  riders: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(dispatchDelivery, initial);

  if (riders.length === 0) {
    return (
      <p className="text-sm text-neutral-500">
        No riders yet. Add a rider account first, then you can send deliveries out.
      </p>
    );
  }

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <label htmlFor={`rider-${id}`} className="text-sm font-medium">
        Rider
      </label>
      <select id={`rider-${id}`} name="rider_id" required defaultValue="" className={inputClass}>
        <option value="" disabled>
          Choose a rider
        </option>
        {riders.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>
      <Err message={state.error} />
      <Button type="submit" disabled={pending} className={primaryBtn}>
        {pending ? "Sending..." : "Send out for delivery"}
      </Button>
    </form>
  );
}

// ---------------- Rider: delivered + cash collected ----------------
export function DeliveredForm({
  id,
  expected,
  exchangeLines = [],
}: {
  id: string;
  expected: number;
  exchangeLines?: ExchangeLine[];
}) {
  const [state, action, pending] = useActionState(markDelivered, initial);
  const [cash, setCash] = useState(String(expected));
  const change = Math.max(0, (Number(cash) || 0) - expected);

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <label htmlFor={`cash-${id}`} className="text-sm font-medium">
        Cash collected from the customer
      </label>
      <input
        id={`cash-${id}`}
        name="cash"
        type="number"
        inputMode="decimal"
        step="0.01"
        min="0"
        required
        value={cash}
        onChange={(e) => setCash(e.target.value)}
        className={inputClass}
      />
      <p className="text-sm text-neutral-500">
        Amount to collect: <span className="font-medium text-neutral-900">{peso.format(expected)}</span>
        {change > 0 ? (
          <>
            {" "}
            · Change to give: <span className="font-medium text-neutral-900">{peso.format(change)}</span>
          </>
        ) : null}
      </p>

      {exchangeLines.length > 0 ? (
        <div className="space-y-3 rounded-xl border border-neutral-200 bg-white p-4">
          <div>
            <p className="text-sm font-medium">Empty cylinders received</p>
            <p className="text-xs text-neutral-500">
              If the customer did not hand over an empty, enter how many are missing. Leave 0 if
              you received all of them.
            </p>
          </div>
          {exchangeLines.map((l) => (
            <div key={l.lineNo} className="flex items-center justify-between gap-3">
              <label htmlFor={`borrowed-${id}-${l.lineNo}`} className="text-sm">
                {l.name}
                <span className="block text-xs text-neutral-500">
                  Exchanged: {l.quantity}
                </span>
              </label>
              <input
                id={`borrowed-${id}-${l.lineNo}`}
                name={`borrowed_${l.lineNo}`}
                type="number"
                inputMode="numeric"
                min={0}
                max={l.quantity}
                step={1}
                defaultValue={0}
                aria-label={`Empties not received for ${l.name}`}
                className={`${inputClass} w-24 text-center`}
              />
            </div>
          ))}
        </div>
      ) : null}

      <Err message={state.error} />
      <Button type="submit" disabled={pending} className={primaryBtn}>
        {pending ? "Saving..." : "Delivered"}
      </Button>
    </form>
  );
}

// ---------------- Owner: payment received ----------------
export function ConfirmForm({
  id,
  expected,
  collected,
  riderName,
  owedTanks = [],
}: {
  id: string;
  expected: number;
  collected: number;
  riderName: string;
  owedTanks?: OwedTank[];
}) {
  const [state, action, pending] = useActionState(confirmPayment, initial);
  const [amount, setAmount] = useState(String(expected));
  const diff = Math.round(((Number(amount) || 0) - expected) * 100) / 100;
  const owedTotal = owedTanks.reduce((s, t) => s + t.qty, 0);

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <p className="text-sm text-neutral-600">
        {riderName} collected {peso.format(collected)} from the customer. You should receive{" "}
        <span className="font-medium text-neutral-900">{peso.format(expected)}</span>.
      </p>

      {owedTotal > 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-medium">
            The customer did not hand over {owedTotal} empty{" "}
            {owedTotal === 1 ? "cylinder" : "cylinders"}.
          </p>
          <ul className="mt-1 list-disc pl-5">
            {owedTanks.map((t, i) => (
              <li key={i}>
                {t.qty} × {t.name}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs">
            Confirming records {owedTotal === 1 ? "it" : "them"} as borrowed. The customer will
            appear under Return cylinder until they bring {owedTotal === 1 ? "it" : "them"} back.
          </p>
        </div>
      ) : null}

      <label htmlFor={`amount-${id}`} className="text-sm font-medium">
        Amount you received
      </label>
      <input
        id={`amount-${id}`}
        name="amount"
        type="number"
        inputMode="decimal"
        step="0.01"
        min="0"
        required
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        className={inputClass}
      />
      <p className={`text-sm ${diff === 0 ? "text-emerald-700" : "text-red-600"}`}>
        {diff === 0
          ? "Matches the expected amount."
          : diff < 0
            ? `Short by ${peso.format(Math.abs(diff))}. This will be flagged.`
            : `Over by ${peso.format(diff)}. This will be flagged.`}
      </p>
      <Err message={state.error} />
      <Button type="submit" disabled={pending} className={primaryBtn}>
        {pending ? "Saving..." : "Payment received"}
      </Button>
    </form>
  );
}

// ---------------- Cancel ----------------
export function CancelForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(cancelDelivery, initial);

  return (
    <details className="group rounded-xl border border-neutral-200 bg-white">
      <summary className="flex h-11 cursor-pointer list-none items-center px-4 text-sm font-medium text-neutral-600 hover:text-red-600">
        Cancel this delivery
      </summary>
      <form action={action} className="space-y-3 border-t border-neutral-100 p-4">
        <input type="hidden" name="id" value={id} />
        <label htmlFor={`reason-${id}`} className="text-sm font-medium">
          Reason
        </label>
        <textarea
          id={`reason-${id}`}
          name="reason"
          rows={2}
          required
          minLength={3}
          maxLength={300}
          placeholder="For example: customer changed their mind"
          className="w-full rounded-xl border border-neutral-200 bg-white px-4 py-3 text-base outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
        />
        <Err message={state.error} />
        <Button
          type="submit"
          disabled={pending}
          className="h-11 w-full rounded-xl bg-red-600 text-base text-white hover:bg-red-700"
        >
          {pending ? "Cancelling..." : "Cancel delivery"}
        </Button>
      </form>
    </details>
  );
}