"use client";

import { useActionState, useState, type ReactNode } from "react";
import {
  addOpening, receivePayment, returnTank, setCheque, type AccountState,
} from "@/app/(app)/sales/accounts/actions";
import { peso2 } from "@/lib/format";

export type Account = {
  customer_id: string;
  name: string;
  phone: string | null;
  balance: number;
  tanks: { size_kg: number; quantity: number }[];
  utangDays: number | null;
  tankDays: number | null;
};

const AGES = [
  { days: 0, label: "All" },
  { days: 7, label: "Over 7 days" },
  { days: 30, label: "Over 30 days" },
];
const oldest = (a: Account) => Math.max(a.utangDays ?? -1, a.tankDays ?? -1);
const ago = (n: number) => (n === 0 ? "today" : `${n} ${n === 1 ? "day" : "days"}`);
export type Cylinder = { id: string; name: string; size_kg: number };
export type Cheque = {
  id: string; name: string; amount: number; cheque_no: string; bank: string; cheque_date: string;
};

const INPUT =
  "h-10 w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 text-sm text-neutral-100 outline-none focus:border-orange-500 [color-scheme:dark]";
const CARD = "rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4";
const BTN =
  "h-10 rounded-lg bg-orange-500 px-4 text-sm font-semibold text-white hover:bg-orange-400 disabled:opacity-60";

function ActionForm({
  action, children, label,
}: {
  action: (p: AccountState, fd: FormData) => Promise<AccountState>;
  children: ReactNode;
  label: string;
}) {
  const [state, formAction, pending] = useActionState(action, { error: null, ok: false });
  return (
    <form action={formAction} className="mt-2 flex flex-wrap items-center gap-2">
      {children}
      <button disabled={pending} className={BTN}>{label}</button>
      {state.error && <p role="alert" className="w-full text-sm text-red-300">{state.error}</p>}
      {state.ok && <p role="status" className="w-full text-sm text-emerald-300">Saved.</p>}
    </form>
  );
}

function PaymentForm({ customer }: { customer: string }) {
  const [method, setMethod] = useState("cash");
  return (
    <ActionForm action={receivePayment} label="Receive payment">
      <input type="hidden" name="customer" value={customer} />
      <select name="method" value={method} onChange={(e) => setMethod(e.target.value)}
        aria-label="Method" className={`${INPUT} sm:w-32`}>
        <option value="cash">Cash</option>
        <option value="gcash">GCash</option>
        <option value="cheque">Cheque</option>
      </select>
      <input name="amount" type="number" step="0.01" min="0.01" required placeholder="Amount ₱"
        aria-label="Amount" className={`${INPUT} sm:w-36`} />
      {method === "gcash" && (
        <input name="reference" placeholder="Reference no." aria-label="Reference" className={`${INPUT} sm:w-40`} />
      )}
      {method === "cheque" && (
        <>
          <input name="cheque_no" required placeholder="Cheque no." aria-label="Cheque number" className={`${INPUT} sm:w-32`} />
          <input name="bank" required placeholder="Bank" aria-label="Bank" className={`${INPUT} sm:w-32`} />
          <input name="cheque_date" type="date" required aria-label="Cheque date" className={`${INPUT} sm:w-40`} />
        </>
      )}
    </ActionForm>
  );
}

export function AccountsManager({
  accounts, cylinders, cheques, isOwner,
}: {
  accounts: Account[];
  cylinders: Cylinder[];
  cheques: Cheque[];
  isOwner: boolean;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [over, setOver] = useState(0);
  const q = query.trim().toLowerCase();
  // Without a search, show only customers who owe money or hold tanks.
  const found = accounts.filter((a) =>
    q ? a.name.toLowerCase().includes(q) : a.balance !== 0 || a.tanks.length > 0,
  );
  // "Over N days" lists the longest overdue first.
  const shown = over
    ? found.filter((a) => oldest(a) > over).sort((x, y) => oldest(y) - oldest(x))
    : found;

  return (
    <div className="mt-4 space-y-4">
      {cheques.length > 0 && (
        <section className={CARD}>
          <h2 className="font-semibold text-white">Pending cheques</h2>
          {cheques.map((c) => (
            <div key={c.id} className="mt-3 border-t border-neutral-800 pt-3 text-sm text-neutral-200">
              <p>{c.name} · {peso2.format(c.amount)} · {c.bank} #{c.cheque_no} · {c.cheque_date}</p>
              {isOwner && (
                <div className="flex gap-2">
                  {(["cleared", "bounced"] as const).map((s) => (
                    <ActionForm key={s} action={setCheque} label={s === "cleared" ? "Cleared" : "Bounced"}>
                      <input type="hidden" name="payment" value={c.id} />
                      <input type="hidden" name="status" value={s} />
                    </ActionForm>
                  ))}
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search any customer"
        aria-label="Search customers" className={INPUT} />

      <div className="flex flex-wrap gap-2">
        {AGES.map((g) => (
          <button key={g.days} type="button" aria-pressed={over === g.days} onClick={() => setOver(g.days)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
              over === g.days ? "bg-orange-500 text-white" : "border border-neutral-800 text-neutral-400"
            }`}>
            {g.label}
          </button>
        ))}
      </div>

      {shown.length === 0 && <p className="text-sm text-neutral-500">Nothing to show.</p>}

      {shown.map((a) => (
        <section key={a.customer_id} className={CARD}>
          <button type="button" aria-expanded={open === a.customer_id}
            onClick={() => setOpen(open === a.customer_id ? null : a.customer_id)}
            className="flex w-full items-center justify-between gap-3 text-left">
            <span>
              <span className="block font-semibold text-white">{a.name}</span>
              <span className="text-xs text-neutral-400">
                {a.tanks.length
                  ? `Borrowed: ${a.tanks.map((t) => `${t.quantity} × ${t.size_kg}kg`).join(", ")}`
                  : "No borrowed tanks"}
                {a.phone ? ` · ${a.phone}` : ""}
              </span>
              {oldest(a) >= 0 && (
                <span className={`block text-xs ${oldest(a) > 30 ? "text-red-300" : oldest(a) > 7 ? "text-amber-300" : "text-neutral-500"}`}>
                  {[
                    a.utangDays !== null && `Utang: ${ago(a.utangDays)}`,
                    a.tankDays !== null && `Tank out: ${ago(a.tankDays)}`,
                  ].filter(Boolean).join(" · ")}
                </span>
              )}
            </span>
            <span className={`tabular-nums font-semibold ${a.balance > 0 ? "text-red-300" : "text-neutral-400"}`}>
              {peso2.format(a.balance)}
            </span>
          </button>

          {open === a.customer_id && (
            <div className="mt-3 border-t border-neutral-800 pt-2">
              {a.balance > 0 && <PaymentForm customer={a.customer_id} />}

              {a.tanks.length > 0 && (
                <ActionForm action={returnTank} label="Return tank">
                  <input type="hidden" name="customer" value={a.customer_id} />
                  <select name="product" aria-label="Cylinder returned" className={`${INPUT} sm:w-56`}>
                    {cylinders
                      .filter((c) => a.tanks.some((t) => t.size_kg === c.size_kg && t.quantity > 0))
                      .map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  <input name="quantity" type="number" min="1" defaultValue={1} aria-label="Quantity"
                    className={`${INPUT} sm:w-20`} />
                </ActionForm>
              )}

              {isOwner && (
                <details className="mt-3 text-sm text-neutral-400">
                  <summary className="cursor-pointer">Add old utang or tanks from paper records</summary>
                  <ActionForm action={addOpening} label="Add">
                    <input type="hidden" name="customer" value={a.customer_id} />
                    <input name="amount" type="number" step="0.01" min="0" placeholder="Old utang ₱"
                      aria-label="Old utang" className={`${INPUT} sm:w-36`} />
                    <select name="product" aria-label="Cylinder" className={`${INPUT} sm:w-56`}>
                      {cylinders.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <input name="quantity" type="number" min="0" placeholder="Tanks" aria-label="Tanks held"
                      className={`${INPUT} sm:w-24`} />
                  </ActionForm>
                </details>
              )}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
