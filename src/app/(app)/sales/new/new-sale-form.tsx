"use client";

import { useActionState, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  Loader2,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { createSale, type CreateSaleState } from "@/app/(app)/sales/actions";
import {
  CYLINDER_TYPES,
  SALE_TYPE_LABEL,
  canExchange,
  consumesStock,
  lineTotal,
  round2,
  type Category,
  type Charge,
  type Product,
  type ProductSaleType,
  type SaleMode,
} from "@/lib/sales";
import { peso2 } from "@/lib/format";

type ProductLine = {
  kind: "product";
  productId: string;
  saleType: ProductSaleType;
  quantity: number;
  returnedProductId?: string; // empty cylinder received (exchange only)
};
type ChargeLine = { kind: "charge"; chargeId: string; amount: string };
type Line = ProductLine | ChargeLine;

const ceilTo = (n: number, step: number) => Math.ceil(n / step) * step;
const INPUT =
  "h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm outline-none transition placeholder:text-neutral-400 focus:border-orange-400 focus:ring-4 focus:ring-orange-100";

const MODES = [
  ["purchase", "New purchase", "Cylinder with gas + deposit"],
  ["refill", "LPG refill", "Swap empty for full"],
] as const;

export function NewSaleForm({
  products,
  categories,
  charges,
}: {
  products: Product[];
  categories: Category[];
  charges: Charge[];
}) {
  const [mode, setMode] = useState<SaleMode>("purchase");
  const [lines, setLines] = useState<Line[]>([]);
  const [tendered, setTendered] = useState("");
  const [note, setNote] = useState("");
  const [cat, setCat] = useState("all");
  const [query, setQuery] = useState("");
  const [state, formAction, pending] = useActionState<CreateSaleState, FormData>(
    createSale,
    { error: null },
  );

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const chargeById = useMemo(() => new Map(charges.map((c) => [c.id, c])), [charges]);

  // Category tabs: only active categories that have products, plus "Other".
  const activeCats = new Set(categories.map((c) => c.id));
  const catOf = (p: Product) =>
    p.category_id && activeCats.has(p.category_id) ? p.category_id : "other";
  const tabs = [
    { id: "all", label: "All" },
    ...categories
      .filter((c) => products.some((p) => catOf(p) === c.id))
      .map((c) => ({ id: c.id, label: c.name })),
    ...(products.some((p) => catOf(p) === "other")
      ? [{ id: "other", label: "Other" }]
      : []),
  ];

  const visible = products.filter(
    (p) =>
      (mode === "purchase" || p.kind === "cylinder") &&
      (cat === "all" || catOf(p) === cat) &&
      p.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  function addProduct(p: Product) {
    const type: ProductSaleType =
      p.kind === "accessory" ? "accessory" : mode === "refill" ? "exchange" : "new";
    const returned = type === "exchange" ? p.id : undefined; // default: same brand back
    setLines((prev) => {
      const i = prev.findIndex(
        (l) =>
          l.kind === "product" &&
          l.productId === p.id &&
          l.saleType === type &&
          l.returnedProductId === returned,
      );
      if (i >= 0) {
        return prev.map((l, idx) =>
          idx === i && l.kind === "product"
            ? { ...l, quantity: Math.min(l.quantity + 1, 999) }
            : l,
        );
      }
      return [
        ...prev,
        {
          kind: "product",
          productId: p.id,
          saleType: type,
          quantity: 1,
          returnedProductId: returned,
        },
      ];
    });
  }

  function addCharge(c: Charge) {
    setLines((prev) =>
      prev.some((l) => l.kind === "charge" && l.chargeId === c.id)
        ? prev
        : [...prev, { kind: "charge", chargeId: c.id, amount: String(c.default_price) }],
    );
  }

  function removeLine(idx: number) {
    setLines((prev) => prev.filter((_, i) => i !== idx));
  }

  function setQty(idx: number, qty: number) {
    if (qty < 1) return removeLine(idx);
    setLines((prev) =>
      prev.map((l, i) =>
        i === idx && l.kind === "product" ? { ...l, quantity: Math.min(qty, 999) } : l,
      ),
    );
  }

  function changeType(idx: number, type: ProductSaleType) {
    setLines((prev) => {
      const cur = prev[idx];
      if (cur.kind !== "product") return prev;
      const returned = type === "exchange" ? cur.productId : undefined;
      const dup = prev.findIndex(
        (l, i) =>
          i !== idx &&
          l.kind === "product" &&
          l.productId === cur.productId &&
          l.saleType === type &&
          l.returnedProductId === returned,
      );
      if (dup === -1) {
        return prev.map((l, i) =>
          i === idx ? { ...cur, saleType: type, returnedProductId: returned } : l,
        );
      }
      return prev
        .map((l, i) =>
          i === dup && l.kind === "product"
            ? { ...l, quantity: Math.min(l.quantity + cur.quantity, 999) }
            : l,
        )
        .filter((_, i) => i !== idx);
    });
  }

  function setReturned(idx: number, returnedId: string) {
    setLines((prev) =>
      prev.map((l, i) =>
        i === idx && l.kind === "product" ? { ...l, returnedProductId: returnedId } : l,
      ),
    );
  }

  function setChargeAmount(idx: number, value: string) {
    const clean = value.replace(/[^0-9.]/g, "");
    setLines((prev) =>
      prev.map((l, i) => (i === idx && l.kind === "charge" ? { ...l, amount: clean } : l)),
    );
  }

  // Stock check across all lines of the same product.
  const used = new Map<string, number>();
  for (const l of lines) {
    if (l.kind === "product" && consumesStock(l.saleType)) {
      used.set(l.productId, (used.get(l.productId) ?? 0) + l.quantity);
    }
  }
  const overStock = new Set<string>();
  for (const [id, qty] of used) {
    if (qty > (byId.get(id)?.stock_full ?? 0)) overStock.add(id);
  }

  const total = round2(
    lines.reduce((s, l) => {
      if (l.kind === "charge") return s + round2(Number(l.amount) || 0);
      const p = byId.get(l.productId);
      return p ? s + lineTotal(p, l.saleType, l.quantity) : s;
    }, 0),
  );

  const tenderedNum = Number(tendered) || 0;
  const change = round2(tenderedNum - total);
  const enough = total > 0 && tenderedNum >= total;
  const chargesValid = lines.every(
    (l) => l.kind === "product" || (l.amount !== "" && Number.isFinite(Number(l.amount))),
  );
  const exchangesValid = lines.every((l) => {
    if (l.kind !== "product" || l.saleType !== "exchange") return true;
    const p = byId.get(l.productId);
    const r = l.returnedProductId ? byId.get(l.returnedProductId) : undefined;
    return !!p && !!r && r.kind === "cylinder" && canExchange(p, r);
  });
  const hasProduct = lines.some((l) => l.kind === "product");
  const canSubmit =
    hasProduct &&
    chargesValid &&
    exchangesValid &&
    overStock.size === 0 &&
    enough &&
    !pending;

  const suggestions = Array.from(
    new Set([total, ceilTo(total, 100), ceilTo(total, 500), ceilTo(total, 1000)]),
  )
    .filter((v) => v >= total && v > 0)
    .slice(0, 4);

  const itemCount = lines.reduce((s, l) => s + (l.kind === "product" ? l.quantity : 1), 0);

  const payload = JSON.stringify({
    items: lines.map((l) =>
      l.kind === "product"
        ? {
            productId: l.productId,
            saleType: l.saleType,
            quantity: l.quantity,
            returnedProductId: l.saleType === "exchange" ? l.returnedProductId : undefined,
          }
        : { chargeId: l.chargeId, saleType: "charge", quantity: 1, amount: Number(l.amount) || 0 },
    ),
    amountTendered: tenderedNum,
    note,
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      {/* ---------- Products + extra charges ---------- */}
      <section className="gp-fade-up">
        {/* Transaction type */}
        <div className="mb-4 grid grid-cols-2 gap-1 rounded-2xl bg-neutral-100 p-1">
          {MODES.map(([key, title, sub]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMode(key)}
              aria-pressed={mode === key}
              className={`rounded-xl px-4 py-3 text-left transition ${
                mode === key ? "bg-white shadow-sm" : "text-neutral-500 hover:text-neutral-800"
              }`}
            >
              <p className="text-sm font-semibold text-neutral-900">{title}</p>
              <p className="text-xs text-neutral-500">{sub}</p>
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex w-fit max-w-full flex-wrap gap-1 rounded-xl bg-neutral-100 p-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCat(t.id)}
                aria-pressed={cat === t.id}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  cat === t.id
                    ? "bg-white text-neutral-900 shadow-sm"
                    : "text-neutral-500 hover:text-neutral-800"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-400"
              aria-hidden="true"
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products"
              aria-label="Search products"
              className={`${INPUT} pl-9`}
            />
          </div>
        </div>

        {visible.length === 0 ? (
          <p className="mt-6 rounded-xl border border-dashed border-neutral-300 py-10 text-center text-sm text-neutral-500">
            No products match.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((p) => {
              const inCart = lines
                .filter((l) => l.kind === "product" && l.productId === p.id)
                .reduce((s, l) => s + (l.kind === "product" ? l.quantity : 0), 0);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addProduct(p)}
                  className="gp-fade-up relative rounded-2xl border border-neutral-200 bg-white p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-md active:scale-[0.99]"
                >
                  {inCart > 0 && (
                    <span className="absolute right-3 top-3 flex size-6 items-center justify-center rounded-full bg-orange-600 text-xs font-semibold text-white">
                      {inCart}
                    </span>
                  )}
                  <p className="pr-8 text-sm font-semibold text-neutral-900">{p.name}</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-neutral-900">
                    {peso2.format(p.price)}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                    <span>
                      {p.kind === "cylinder"
                        ? `${p.stock_full} full · ${p.stock_empty} empty`
                        : `${p.stock_full} in stock`}
                    </span>
                    {p.stock_full === 0 && (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-700">
                        Out of stock
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {charges.length > 0 && (
          <div className="mt-6 rounded-2xl border border-neutral-200 bg-white p-4">
            <h3 className="text-sm font-semibold text-neutral-900">Extra charges</h3>
            <p className="mt-0.5 text-xs text-neutral-500">
              Add to this sale. You can change the amount in the cart.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {charges.map((c) => {
                const added = lines.some((l) => l.kind === "charge" && l.chargeId === c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => addCharge(c)}
                    disabled={added}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition ${
                      added
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-neutral-200 text-neutral-700 hover:border-orange-300 hover:bg-orange-50"
                    }`}
                  >
                    {added ? (
                      <Check className="size-4" aria-hidden="true" />
                    ) : (
                      <Plus className="size-4" aria-hidden="true" />
                    )}
                    {c.name}
                    <span className="tabular-nums text-neutral-400">
                      {peso2.format(c.default_price)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* ---------- Cart + payment ---------- */}
      <form
        action={formAction}
        className="gp-fade-up h-fit rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm lg:sticky lg:top-6"
      >
        <input type="hidden" name="payload" value={payload} />

        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold tracking-tight text-neutral-900">
            Current sale
          </h2>
          {itemCount > 0 && (
            <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-medium text-orange-700">
              {itemCount} {itemCount === 1 ? "item" : "items"}
            </span>
          )}
        </div>

        {lines.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-center">
            <div className="flex size-11 items-center justify-center rounded-full bg-neutral-100 text-neutral-400">
              <ShoppingCart className="size-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm text-neutral-500">Tap a product to add it</p>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-neutral-100">
            {lines.map((l, idx) => {
              if (l.kind === "charge") {
                const c = chargeById.get(l.chargeId);
                if (!c) return null;
                return (
                  <li key={`c:${l.chargeId}`} className="gp-fade-up py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-neutral-900">{c.name}</p>
                        <p className="text-xs text-neutral-400">Extra charge</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeLine(idx)}
                        aria-label={`Remove ${c.name}`}
                        className="rounded-md p-1 text-neutral-400 transition hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="relative mt-2">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-neutral-400">
                        ₱
                      </span>
                      <input
                        inputMode="decimal"
                        value={l.amount}
                        onChange={(e) => setChargeAmount(idx, e.target.value)}
                        aria-label={`${c.name} amount`}
                        className={`${INPUT} h-9 pl-7 tabular-nums`}
                      />
                    </div>
                  </li>
                );
              }

              const p = byId.get(l.productId);
              if (!p) return null;
              const over = overStock.has(p.id) && consumesStock(l.saleType);
              return (
                <li
                  key={`p:${l.productId}:${l.saleType}:${l.returnedProductId ?? ""}`}
                  className="gp-fade-up py-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-neutral-900">{p.name}</p>
                    <button
                      type="button"
                      onClick={() => removeLine(idx)}
                      aria-label={`Remove ${p.name}`}
                      className="rounded-md p-1 text-neutral-400 transition hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>

                  {p.kind === "cylinder" ? (
                    <select
                      value={l.saleType}
                      onChange={(e) => changeType(idx, e.target.value as ProductSaleType)}
                      aria-label={`Sale type for ${p.name}`}
                      className="mt-2 h-9 w-full rounded-lg border border-neutral-200 bg-white px-2 text-sm outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
                    >
                      {CYLINDER_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {SALE_TYPE_LABEL[t]}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p className="mt-1 text-xs text-neutral-400">Accessory</p>
                  )}

                  {l.saleType === "exchange" && (
                    <div className="mt-2">
                      <label className="text-xs font-medium text-neutral-500">
                        Empty received
                      </label>
                      <select
                        value={l.returnedProductId ?? p.id}
                        onChange={(e) => setReturned(idx, e.target.value)}
                        aria-label={`Empty cylinder returned for ${p.name}`}
                        className="mt-1 h-9 w-full rounded-lg border border-neutral-200 bg-white px-2 text-sm outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
                      >
                        {products
                          .filter((x) => x.kind === "cylinder" && canExchange(p, x))
                          .map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  )}

                  {l.saleType === "new" && p.deposit > 0 && (
                    <p className="mt-1.5 text-xs text-neutral-500">
                      Includes {peso2.format(p.deposit)} deposit each
                    </p>
                  )}
                  {over && (
                    <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-red-600">
                      <AlertCircle className="size-3.5" aria-hidden="true" />
                      Only {p.stock_full} in stock
                    </p>
                  )}

                  <div className="mt-2 flex items-center justify-between">
                    <div className="inline-flex items-center rounded-lg border border-neutral-200">
                      <button
                        type="button"
                        onClick={() => setQty(idx, l.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="flex size-8 items-center justify-center text-neutral-600 transition hover:bg-neutral-50"
                      >
                        <Minus className="size-3.5" aria-hidden="true" />
                      </button>
                      <span className="w-8 text-center text-sm font-medium tabular-nums">
                        {l.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQty(idx, l.quantity + 1)}
                        aria-label="Increase quantity"
                        className="flex size-8 items-center justify-center text-neutral-600 transition hover:bg-neutral-50"
                      >
                        <Plus className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="text-sm font-semibold tabular-nums text-neutral-900">
                      {peso2.format(lineTotal(p, l.saleType, l.quantity))}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-2 border-t border-dashed border-neutral-200 pt-4">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-medium text-neutral-500">Total</span>
            <span className="text-2xl font-semibold tracking-tight tabular-nums text-neutral-900">
              {peso2.format(total)}
            </span>
          </div>

          <label className="mt-4 block text-sm font-medium text-neutral-700" htmlFor="tendered">
            Cash received
          </label>
          <div className="relative mt-1.5">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-neutral-400">
              ₱
            </span>
            <input
              id="tendered"
              inputMode="decimal"
              autoComplete="off"
              value={tendered}
              onChange={(e) => setTendered(e.target.value.replace(/[^0-9.]/g, ""))}
              placeholder="0.00"
              className={`${INPUT} h-11 pl-7 text-base tabular-nums`}
            />
          </div>

          {suggestions.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {suggestions.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setTendered(String(v))}
                  className="rounded-lg border border-neutral-200 px-2.5 py-1 text-xs font-medium tabular-nums text-neutral-700 transition hover:border-orange-300 hover:bg-orange-50"
                >
                  {v === total ? "Exact" : peso2.format(v).replace(".00", "")}
                </button>
              ))}
            </div>
          )}

          {tendered !== "" && total > 0 && (
            <div
              className={`mt-3 flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium ${
                enough ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
              }`}
            >
              <span>{enough ? "Change due" : "Short by"}</span>
              <span className="tabular-nums">{peso2.format(Math.abs(change))}</span>
            </div>
          )}

          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={200}
            placeholder="Note (optional)"
            aria-label="Note"
            className={`${INPUT} mt-3`}
          />

          {state.error && (
            <p
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {state.error}
            </p>
          )}

          <button
            type="submit"
            disabled={!canSubmit}
            className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-orange-600 text-sm font-semibold text-white shadow-sm shadow-orange-600/20 transition hover:bg-orange-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-400 disabled:shadow-none"
          >
            {pending ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Saving…
              </>
            ) : (
              <>Complete sale · {peso2.format(total)}</>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}