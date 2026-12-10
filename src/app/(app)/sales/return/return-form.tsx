"use client";

import { useActionState, useMemo, useState } from "react";
import { AlertCircle, Check, Loader2, RotateCcw } from "lucide-react";
import { returnCylinders, type ReturnState } from "./actions";

export type OwingCustomer = {
  id: string;
  name: string;
  phone: string | null;
  // what they still owe, per size
  owed: { size: number; qty: number }[];
};
export type CylinderOption = { id: string; name: string; size: number };

const HEADING = "[font-family:var(--font-display)]";
const SELECT =
  "h-10 w-full rounded-lg border border-neutral-800 bg-neutral-900 px-2 text-sm text-neutral-100 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 [color-scheme:dark]";

export function ReturnForm({
  customers,
  options,
}: {
  customers: OwingCustomer[];
  options: CylinderOption[];
}) {
  const [customerId, setCustomerId] = useState("");
  const [qty, setQty] = useState<Record<number, string>>({});
  const [brand, setBrand] = useState<Record<number, string>>({});
  const [state, formAction, pending] = useActionState<ReturnState, FormData>(returnCylinders, {
    error: null,
    done: null,
  });

  const customer = customers.find((c) => c.id === customerId) ?? null;

  const items = useMemo(() => {
    if (!customer) return [];
    return customer.owed.flatMap((o) => {
      const n = Math.min(o.qty, Math.max(0, Math.trunc(Number(qty[o.size]) || 0)));
      const opts = options.filter((x) => x.size === o.size);
      const productId = brand[o.size] || opts[0]?.id;
      return n > 0 && productId ? [{ productId, quantity: n }] : [];
    });
  }, [customer, qty, brand, options]);

  const payload = JSON.stringify({ customerId, items });

  return (
    <form action={formAction} className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 sm:p-6">
      <input type="hidden" name="payload" value={payload} />

      <h2 className={`${HEADING} text-lg font-semibold text-white`}>Customer</h2>
      <p className="text-xs text-neutral-500">Only customers who still owe a cylinder are listed.</p>
      <select
        value={customerId}
        onChange={(e) => {
          setCustomerId(e.target.value);
          setQty({});
          setBrand({});
        }}
        aria-label="Customer"
        className={`${SELECT} mt-3 h-11`}
      >
        <option value="">Choose customer…</option>
        {customers.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
            {c.phone ? ` · ${c.phone}` : ""} — owes{" "}
            {c.owed.map((o) => `${o.qty}×${o.size}kg`).join(", ")}
          </option>
        ))}
      </select>

      {customer && (
        <div className="mt-5 space-y-3">
          <h3 className={`${HEADING} text-sm font-semibold text-white`}>Cylinders returned</h3>
          {customer.owed.map((o) => {
            const opts = options.filter((x) => x.size === o.size);
            return (
              <div
                key={o.size}
                className="grid items-center gap-3 rounded-xl border border-neutral-800 bg-neutral-900 p-3 sm:grid-cols-[7rem_1fr_6rem]"
              >
                <div>
                  <p className="text-sm font-semibold text-white">{o.size} kg</p>
                  <p className="text-xs text-neutral-500">Owes {o.qty}</p>
                </div>
                <select
                  value={brand[o.size] ?? opts[0]?.id ?? ""}
                  onChange={(e) => setBrand((b) => ({ ...b, [o.size]: e.target.value }))}
                  aria-label={`Brand returned for ${o.size} kg`}
                  className={SELECT}
                >
                  {opts.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0}
                  max={o.qty}
                  inputMode="numeric"
                  value={qty[o.size] ?? ""}
                  onChange={(e) => setQty((q) => ({ ...q, [o.size]: e.target.value }))}
                  placeholder="Qty"
                  aria-label={`Quantity returned, ${o.size} kg`}
                  className={SELECT}
                />
              </div>
            );
          })}
          <button
            type="button"
            onClick={() =>
              setQty(Object.fromEntries(customer.owed.map((o) => [o.size, String(o.qty)])))
            }
            className="text-xs font-medium text-orange-400 hover:text-orange-300"
          >
            Return everything they owe
          </button>
        </div>
      )}

      {state.error && (
        <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-300">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {state.error}
        </p>
      )}
      {state.done && !state.error && (
        <p className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-sm text-emerald-300">
          <Check className="size-4 shrink-0" aria-hidden="true" />
          {state.done}
        </p>
      )}

      <button
        type="submit"
        disabled={!customer || items.length === 0 || pending}
        className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 text-base font-semibold text-white shadow-lg shadow-orange-500/20 transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:bg-neutral-800 disabled:text-neutral-500 disabled:shadow-none"
      >
        {pending ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Saving…
          </>
        ) : (
          <>
            <RotateCcw className="size-4" aria-hidden="true" />
            Record returned cylinder
          </>
        )}
      </button>
    </form>
  );
}
