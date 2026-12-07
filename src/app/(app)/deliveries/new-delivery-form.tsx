"use client";

import { useActionState, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { peso } from "@/lib/deliveries";
import { createDeliveryOrder } from "./actions";

type Customer = { id: string; name: string; phone: string | null; address: string | null };
type Product = { id: string; name: string; price: number; deposit: number; stock: number; kind: string };
type Charge = { id: string; name: string; amount: number };
type Rider = { id: string; name: string };

type LineType = "exchange" | "new" | "refill" | "accessory";
type Line = { key: string; productId: string; type: LineType; qty: number };
type Fee = { key: string; chargeId: string; name: string; amount: string };

const TYPE_LABEL: Record<string, string> = {
  exchange: "Exchange",
  new: "New cylinder",
  refill: "Refill",
};

const HEADING = "[font-family:var(--font-display)]";
const SCROLL = "[scrollbar-width:thin] [scrollbar-color:#404040_transparent]";

const inputClass =
  "w-full rounded-xl border border-neutral-800 bg-neutral-900 px-4 text-base text-neutral-100 " +
  "outline-none transition placeholder:text-neutral-500 " +
  "focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20";

let keyCounter = 0;
const nextKey = () => `k${++keyCounter}`;

function Panel({
  title,
  hint,
  action,
  footer,
  className = "",
  children,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  footer?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={`flex min-h-0 flex-col rounded-2xl border border-neutral-800 bg-neutral-900/60 ${className}`}
    >
      <div className="flex shrink-0 items-center justify-between gap-3 px-5 pt-5 sm:px-6">
        <div>
          <h2 className={`${HEADING} text-lg font-semibold text-white`}>{title}</h2>
          {hint ? <p className="text-sm text-neutral-500">{hint}</p> : null}
        </div>
        {action}
      </div>
      <div className={`min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6 ${SCROLL}`}>{children}</div>
      {footer ? (
        <div className="shrink-0 border-t border-neutral-800 px-5 py-4 sm:px-6">{footer}</div>
      ) : null}
    </section>
  );
}

export function NewDeliveryForm({
  customers,
  products,
  charges,
  riders,
  initialCustomerId,
}: {
  customers: Customer[];
  products: Product[];
  charges: Charge[];
  riders: Rider[];
  initialCustomerId: string | null;
}) {
  const [state, action, pending] = useActionState(createDeliveryOrder, { error: null });

  const initial = customers.find((c) => c.id === initialCustomerId) ?? null;
  const [customer, setCustomer] = useState<Customer | null>(initial);
  const [search, setSearch] = useState("");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [fees, setFees] = useState<Fee[]>([]);
  const [riderName, setRiderName] = useState("");

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    const digits = q.replace(/\D/g, "");
    const list = q
      ? customers.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            (digits.length > 0 && (c.phone ?? "").includes(digits)),
        )
      : customers;
    return list.slice(0, 4);
  }, [customers, search]);

  function pick(c: Customer) {
    setCustomer(c);
    setAddress(c.address ?? "");
    setPhone(c.phone ?? "");
    setSearch("");
  }

  function addProduct(p: Product) {
    const type: LineType = p.kind === "accessory" ? "accessory" : "exchange";
    setLines((prev) => {
      const i = prev.findIndex((l) => l.productId === p.id && l.type === type);
      if (i >= 0) {
        return prev.map((l, idx) => (idx === i ? { ...l, qty: Math.min(l.qty + 1, 1000) } : l));
      }
      return [...prev, { key: nextKey(), productId: p.id, type, qty: 1 }];
    });
  }

  const setQty = (key: string, qty: number) =>
    setLines((prev) =>
      prev.map((l) => (l.key === key ? { ...l, qty: Math.max(1, Math.min(qty, 1000)) } : l)),
    );
  const setType = (key: string, type: LineType) =>
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, type } : l)));
  const removeLine = (key: string) => setLines((prev) => prev.filter((l) => l.key !== key));

  const addFee = (c: Charge) =>
    setFees((prev) => [...prev, { key: nextKey(), chargeId: c.id, name: c.name, amount: String(c.amount) }]);
  const setFeeAmount = (key: string, amount: string) =>
    setFees((prev) => prev.map((f) => (f.key === key ? { ...f, amount } : f)));
  const removeFee = (key: string) => setFees((prev) => prev.filter((f) => f.key !== key));

  const lineTotalOf = (l: Line) => {
    const p = byId.get(l.productId);
    if (!p) return 0;
    return l.qty * (p.price + (l.type === "new" ? p.deposit : 0));
  };

  const qtyInCart = (productId: string) =>
    lines.filter((l) => l.productId === productId).reduce((s, l) => s + l.qty, 0);

  const total =
    lines.reduce((sum, l) => sum + lineTotalOf(l), 0) +
    fees.reduce((sum, f) => sum + (Number(f.amount) || 0), 0);

  const itemCount = lines.reduce((s, l) => s + l.qty, 0);

  const payload = JSON.stringify([
    ...lines.map((l) => ({ sale_type: l.type, product_id: l.productId, quantity: l.qty })),
    ...fees.map((f) => ({ sale_type: "charge", charge_id: f.chargeId, amount: Number(f.amount) || 0 })),
  ]);

  const canSave = !!customer && address.trim().length > 0 && lines.length > 0;

  const blocker = !customer
    ? "Choose a customer."
    : address.trim().length === 0
      ? "Enter the delivery address."
      : lines.length === 0
        ? "Add at least one product."
        : null;

  return (
    <form
      action={action}
      className="mt-4 grid min-h-0 flex-1 gap-4 lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)]"
    >
      <input type="hidden" name="customer_id" value={customer?.id ?? ""} />
      <input type="hidden" name="payload" value={payload} />

      {/* ---------------- Column 1: customer ---------------- */}
      <Panel title="Customer" hint="Who is calling?" className="lg:col-span-4">
        <div className="space-y-5">
          {customer ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-orange-500/20 bg-orange-500/10 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-orange-500/20 text-base font-semibold text-orange-300">
                  {customer.name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold text-white">{customer.name}</p>
                  <p className="truncate text-sm text-neutral-400">{customer.phone ?? "No phone saved"}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCustomer(null)}
                className="h-10 shrink-0 rounded-lg px-3 text-sm font-medium text-orange-300 transition hover:bg-orange-500/15"
              >
                Change
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Type a name or phone number"
                aria-label="Search customers"
                autoComplete="off"
                className={`${inputClass} h-12`}
              />
              {matches.length > 0 ? (
                <ul className="divide-y divide-neutral-800 overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950/50">
                  {matches.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => pick(c)}
                        className="flex min-h-14 w-full flex-col items-start justify-center px-4 py-2 text-left transition hover:bg-neutral-800/60"
                      >
                        <span className="text-base font-medium text-neutral-100">{c.name}</span>
                        <span className="text-sm text-neutral-500">
                          {[c.phone, c.address].filter(Boolean).join(" · ") || "No details saved"}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-neutral-500">No customer found.</p>
              )}
              <Link
                href="/customers/new"
                className="inline-block text-sm font-medium text-orange-400 hover:underline"
              >
                New caller? Add a customer first
              </Link>
            </div>
          )}

          <div className="space-y-2">
            <label htmlFor="address" className="text-sm font-medium text-neutral-300">
              Delivery address
            </label>
            <textarea
              id="address"
              name="address"
              rows={3}
              maxLength={300}
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street, barangay, landmark"
              className={`${inputClass} resize-none py-3`}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="phone" className="text-sm font-medium text-neutral-300">
              Phone <span className="font-normal text-neutral-500">(optional)</span>
            </label>
            <input
              id="phone"
              name="phone"
              type="tel"
              inputMode="tel"
              maxLength={20}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={`${inputClass} h-12`}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="note" className="text-sm font-medium text-neutral-300">
              Note <span className="font-normal text-neutral-500">(optional)</span>
            </label>
            <textarea
              id="note"
              name="note"
              rows={2}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="For example: call when you arrive"
              className={`${inputClass} resize-none py-3`}
            />
          </div>
        </div>
      </Panel>

      {/* ---------------- Column 2: products ---------------- */}
      <Panel
        title="Products"
        hint="Tap to add to the order"
        className="lg:col-span-4"
        footer={
          charges.length > 0 ? (
            <div>
              <p className="text-sm font-medium text-neutral-300">Fees</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {charges.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => addFee(c)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-neutral-700 px-4 text-sm font-medium text-neutral-300 transition hover:border-orange-500/50 hover:bg-orange-500/10 hover:text-orange-200 active:scale-[0.98]"
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
          ) : undefined
        }
      >
        {products.length === 0 ? (
          <p className="text-sm text-neutral-500">No products yet. Add them in the sales catalog first.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {products.map((p) => {
              const inCart = qtyInCart(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addProduct(p)}
                  className={`relative flex min-h-28 flex-col items-start justify-between rounded-xl border p-4 text-left transition active:scale-[0.98] ${
                    inCart > 0
                      ? "border-orange-500/60 bg-orange-500/10"
                      : "border-neutral-800 bg-neutral-950/40 hover:border-orange-500/40 hover:bg-orange-500/5"
                  }`}
                >
                  {inCart > 0 ? (
                    <span className="absolute right-3 top-3 flex size-7 items-center justify-center rounded-full bg-orange-500 text-xs font-bold text-white">
                      {inCart}
                    </span>
                  ) : null}
                  <span className="pr-8 text-base font-semibold leading-snug text-neutral-100">{p.name}</span>
                  <span>
                    <span className={`${HEADING} block text-lg font-semibold tabular-nums text-white`}>
                      {peso.format(p.price)}
                    </span>
                    <span className={`text-xs ${p.stock <= 0 ? "text-red-400" : "text-neutral-500"}`}>
                      {p.stock <= 0 ? "Out of stock" : `${p.stock} in stock`}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </Panel>

      {/* ---------------- Column 3: order ---------------- */}
      <Panel
        title="Order"
        hint={itemCount > 0 ? `${itemCount} item${itemCount === 1 ? "" : "s"}` : "Nothing added yet"}
        className="lg:col-span-4"
        footer={
          <div className="space-y-4">
            <div className="flex items-end justify-between">
              <span className="text-sm text-neutral-400">Estimated total</span>
              <span className={`${HEADING} text-3xl font-semibold tabular-nums text-white`}>
                {peso.format(total)}
              </span>
            </div>

            <div className="space-y-2">
              <label htmlFor="rider_name" className="text-sm font-medium text-neutral-300">
                Rider <span className="font-normal text-neutral-500">(to send out now)</span>
              </label>
              <input
                id="rider_name"
                name="rider_name"
                list="rider-list"
                value={riderName}
                onChange={(e) => setRiderName(e.target.value)}
                maxLength={60}
                autoComplete="off"
                placeholder="Rider name"
                className={`${inputClass} h-12`}
              />
              <datalist id="rider-list">
                {riders.map((r) => (
                  <option key={r.id} value={r.name} />
                ))}
              </datalist>
            </div>

            {state.error ? (
              <p
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
              >
                {state.error}
              </p>
            ) : null}

            {blocker || !riderName.trim() ? (
              <p className="text-sm text-neutral-500">
                {blocker ?? "Type a rider name to send it out now."}
              </p>
            ) : null}

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <Button
                type="submit"
                name="mode"
                value="later"
                variant="outline"
                disabled={pending || !canSave}
                className="h-12 w-full rounded-xl border-neutral-700 bg-transparent text-base text-neutral-200 hover:bg-neutral-800 hover:text-white disabled:opacity-40"
              >
                Save for later
              </Button>
              <Button
                type="submit"
                name="mode"
                value="send"
                disabled={pending || !canSave || !riderName.trim()}
                className="h-12 w-full rounded-xl bg-orange-500 text-base font-semibold text-white hover:bg-orange-400 disabled:opacity-40"
              >
                {pending ? "Saving..." : "Save & send out"}
              </Button>
            </div>
          </div>
        }
      >
        {lines.length === 0 && fees.length === 0 ? (
          <div className="flex h-full min-h-40 flex-col items-center justify-center text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-neutral-800 text-neutral-500">
              <ShoppingBag className="size-7" aria-hidden="true" />
            </span>
            <p className="mt-3 text-base font-medium text-neutral-300">No items yet</p>
            <p className="text-sm text-neutral-500">Tap a product to add it.</p>
          </div>
        ) : (
          <ul className="-mx-1 divide-y divide-neutral-800">
            {lines.map((l) => {
              const p = byId.get(l.productId);
              if (!p) return null;
              return (
                <li key={l.key} className="space-y-3 px-1 py-4 first:pt-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-base font-semibold text-neutral-100">{p.name}</p>
                      {l.type === "new" ? (
                        <p className="text-xs text-neutral-500">
                          Includes {peso.format(p.deposit)} deposit per cylinder
                        </p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <span className="text-base font-semibold tabular-nums text-white">
                        {peso.format(lineTotalOf(l))}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeLine(l.key)}
                        aria-label={`Remove ${p.name}`}
                        className="flex size-9 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-neutral-800 hover:text-neutral-200"
                      >
                        <X className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {l.type === "accessory" ? (
                      <span className="rounded-lg bg-neutral-800 px-3 py-2 text-xs font-medium text-neutral-300">
                        Accessory
                      </span>
                    ) : (
                      <div className="inline-flex rounded-xl bg-neutral-800 p-1" role="group" aria-label="Sale type">
                        {(["exchange", "new", "refill"] as const).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setType(l.key, t)}
                            aria-pressed={l.type === t}
                            className={`min-h-9 rounded-lg px-3 text-xs font-medium transition ${
                              l.type === t
                                ? "bg-orange-500 text-white shadow-sm"
                                : "text-neutral-400 hover:text-neutral-200"
                            }`}
                          >
                            {TYPE_LABEL[t]}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setQty(l.key, l.qty - 1)}
                        aria-label="Less"
                        className="flex size-10 items-center justify-center rounded-lg border border-neutral-700 text-neutral-300 transition hover:bg-neutral-800"
                      >
                        <Minus className="size-4" aria-hidden="true" />
                      </button>
                      <span className="w-8 text-center text-base font-semibold tabular-nums text-white">
                        {l.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQty(l.key, l.qty + 1)}
                        aria-label="More"
                        className="flex size-10 items-center justify-center rounded-lg border border-neutral-700 text-neutral-300 transition hover:bg-neutral-800"
                      >
                        <Plus className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}

            {fees.map((f) => (
              <li key={f.key} className="flex items-center gap-2 px-1 py-4">
                <span className="flex-1 text-base font-medium text-neutral-200">{f.name}</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={f.amount}
                  onChange={(e) => setFeeAmount(f.key, e.target.value)}
                  aria-label={`${f.name} amount`}
                  className={`${inputClass} h-11 w-32 text-right`}
                />
                <button
                  type="button"
                  onClick={() => removeFee(f.key)}
                  aria-label={`Remove ${f.name}`}
                  className="flex size-9 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-neutral-800 hover:text-neutral-200"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </form>
  );
}