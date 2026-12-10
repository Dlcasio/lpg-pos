"use client";

import { useActionState, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  Loader2,
  MapPin,
  Minus,
  Phone,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  User,
  X,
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

export type SaleCustomer = {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
};

type ProductLine = {
  kind: "product";
  productId: string;
  saleType: ProductSaleType;
  quantity: number;
  returnedProductId?: string; // empty cylinder received (exchange only)
  borrowed?: number; // empties not handed in yet
};
type ChargeLine = { kind: "charge"; chargeId: string; amount: string };
type Line = ProductLine | ChargeLine;

const HEADING = "[font-family:var(--font-display)]";
const SCROLL = "[scrollbar-width:thin] [scrollbar-color:#404040_transparent]";
const ceilTo = (n: number, step: number) => Math.ceil(n / step) * step;
const cleanPhone = (raw: string) => {
  const t = raw.trim();
  return (t.startsWith("+") ? "+" : "") + t.replace(/\D/g, "");
};

const INPUT =
  "h-11 w-full rounded-xl border border-neutral-800 bg-neutral-900 px-3 text-sm text-neutral-100 outline-none transition placeholder:text-neutral-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 [color-scheme:dark]";
const SELECT =
  "h-10 w-full rounded-lg border border-neutral-800 bg-neutral-900 px-2 text-sm text-neutral-100 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 [color-scheme:dark]";
const LABEL = "mb-1.5 block text-xs font-medium text-neutral-400";

const METHODS = [
  ["cash", "Cash"],
  ["gcash", "GCash"],
  ["cheque", "Cheque"],
  ["utang", "Utang"],
  ["split", "Split"],
] as const;
type Method = (typeof METHODS)[number][0];

const MODES = [
  ["purchase", "New purchase", "Cylinder with gas + deposit"],
  ["refill", "LPG refill", "Swap empty for full"],
] as const;

export function NewSaleForm({
  products,
  categories,
  charges,
  customers,
}: {
  products: Product[];
  categories: Category[];
  charges: Charge[];
  customers: SaleCustomer[];
}) {
  const [mode, setMode] = useState<SaleMode>("purchase");
  const [lines, setLines] = useState<Line[]>([]);
  const [tendered, setTendered] = useState("");
  const [note, setNote] = useState("");
  const [gcash, setGcash] = useState("");
  const [gcashRef, setGcashRef] = useState("");
  const [chequeAmt, setChequeAmt] = useState("");
  const [chequeNo, setChequeNo] = useState("");
  const [bank, setBank] = useState("");
  const [chequeDate, setChequeDate] = useState("");
  const [method, setMethod] = useState<Method>("cash");
  const [splitCredit, setSplitCredit] = useState(false);
  const [cat, setCat] = useState("all");
  const [query, setQuery] = useState("");

  // Customer (optional)
  const [picked, setPicked] = useState<SaleCustomer | null>(null);
  const [cName, setCName] = useState("");
  const [cPhone, setCPhone] = useState("");
  const [cAddress, setCAddress] = useState("");
  const [suggestOpen, setSuggestOpen] = useState(false);

  const [state, formAction, pending] = useActionState<CreateSaleState, FormData>(
    createSale,
    { error: null },
  );

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const chargeById = useMemo(() => new Map(charges.map((c) => [c.id, c])), [charges]);

  /* ---------- customer ---------- */
  const matches = useMemo(() => {
    const qn = cName.trim().toLowerCase();
    const qp = cPhone.replace(/\D/g, "");
    if (!qn && qp.length < 3) return [];
    return customers
      .filter(
        (c) =>
          (qn && c.name.toLowerCase().includes(qn)) ||
          (qp.length >= 3 && (c.phone ?? "").replace(/\D/g, "").includes(qp)),
      )
      .slice(0, 5);
  }, [customers, cName, cPhone]);

  const anyCustomerInput =
    cName.trim() !== "" || cPhone.trim() !== "" || cAddress.trim() !== "";

  const customerError: string | null = picked
    ? null
    : anyCustomerInput && cName.trim() === ""
      ? "Enter the customer's name to save them."
      : cPhone.trim() !== "" && !/^\+?\d{5,19}$/.test(cleanPhone(cPhone))
        ? "Enter a valid phone number."
        : null;

  function pickCustomer(c: SaleCustomer) {
    setPicked(c);
    setCName("");
    setCPhone("");
    setCAddress("");
    setSuggestOpen(false);
  }

  function clearCustomer() {
    setPicked(null);
    setCName("");
    setCPhone("");
    setCAddress("");
  }

  /* ---------- products ---------- */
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

  function setBorrowed(idx: number, n: number) {
    setLines((prev) =>
      prev.map((l, i) => (i === idx && l.kind === "product" ? { ...l, borrowed: n } : l)),
    );
  }

  function setChargeAmount(idx: number, value: string) {
    const cleaned = value.replace(/[^0-9.]/g, "");
    setLines((prev) =>
      prev.map((l, i) => (i === idx && l.kind === "charge" ? { ...l, amount: cleaned } : l)),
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

  // Only the chosen method counts; hidden fields are ignored.
  const split = method === "split";
  const usesCash = method === "cash" || method === "utang" || split;
  const tenderedNum = usesCash ? Number(tendered) || 0 : 0;
  const gcashNum = method === "gcash" ? total : split ? Number(gcash) || 0 : 0;
  const chequeNum = method === "cheque" ? total : split ? Number(chequeAmt) || 0 : 0;
  const allowCredit = method === "utang" || (split && splitCredit);
  const cashDue = round2(Math.max(0, total - gcashNum - chequeNum));
  const overNonCash = round2(gcashNum + chequeNum) > total;
  const short = round2(Math.max(0, cashDue - tenderedNum));
  const change = round2(Math.max(0, tenderedNum - cashDue));
  const enough = total > 0 && !overNonCash && (short === 0 || allowCredit);

  const borrowed = lines.flatMap((l) => {
    if (l.kind !== "product" || l.saleType !== "exchange") return [];
    const quantity = Math.min(l.borrowed ?? 0, l.quantity);
    return quantity > 0 ? [{ productId: l.returnedProductId ?? l.productId, quantity }] : [];
  });

  const hasCustomer = !!picked || cName.trim() !== "";
  const hasDeposit = lines.some(
    (l) =>
      l.kind === "product" &&
      l.saleType === "new" &&
      (byId.get(l.productId)?.deposit ?? 0) > 0,
  );
  const needsCustomer =
    !hasCustomer &&
    ((allowCredit && short > 0) || chequeNum > 0 || borrowed.length > 0 || hasDeposit);
  const chequeIncomplete = chequeNum > 0 && (!chequeNo.trim() || !bank.trim() || !chequeDate);
  const paymentError = overNonCash
    ? "GCash and cheque are more than the total."
    : needsCustomer
      ? "Choose a customer for utang, cheque, borrowed tanks or a cylinder deposit."
      : chequeIncomplete
        ? "Enter the cheque number, bank and date."
        : null;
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
    !paymentError &&
    !customerError &&
    !pending;

  const suggestions = Array.from(
    new Set([cashDue, ceilTo(cashDue, 100), ceilTo(cashDue, 500), ceilTo(cashDue, 1000)]),
  )
    .filter((v) => v >= cashDue && v > 0)
    .slice(0, 4);

  const itemCount = lines.reduce((s, l) => s + (l.kind === "product" ? l.quantity : 1), 0);

  const customerPayload = picked
    ? { id: picked.id }
    : cName.trim()
      ? { name: cName.trim(), phone: cPhone.trim(), address: cAddress.trim() }
      : null;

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
    gcash: { amount: gcashNum, reference: gcashRef },
    cheque: { amount: chequeNum, chequeNo, bank, date: chequeDate },
    allowCredit: allowCredit && short > 0,
    borrowed,
    note,
    customer: customerPayload,
  });

  return (
    <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[minmax(0,1fr)]">
      {/* ================= LEFT: customer + products ================= */}
      <section className="flex min-h-0 flex-col gap-4">
        {/* Customer */}
        <div className="gp-fade-up shrink-0 rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className={`${HEADING} text-sm font-semibold text-white`}>Customer</h2>
              <p className="text-xs text-neutral-500">
                Required for utang, cheques, borrowed tanks and cylinder deposits.
              </p>
            </div>
            {(picked || anyCustomerInput) && (
              <button
                type="button"
                onClick={clearCustomer}
                className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-neutral-400 transition hover:bg-neutral-800 hover:text-white"
              >
                <X className="size-3.5" aria-hidden="true" />
                Clear
              </button>
            )}
          </div>

          {picked ? (
            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-orange-500/25 bg-orange-500/10 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-orange-500/20 text-sm font-semibold text-orange-300">
                  {picked.name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{picked.name}</p>
                  <p className="truncate text-xs text-neutral-400">
                    {[picked.phone, picked.address].filter(Boolean).join(" · ") ||
                      "No details saved"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={clearCustomer}
                className="h-9 shrink-0 rounded-lg px-3 text-sm font-medium text-orange-300 transition hover:bg-orange-500/15"
              >
                Change
              </button>
            </div>
          ) : (
            <div className="relative mt-3">
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1.4fr]">
                <div>
                  <label htmlFor="c-name" className={LABEL}>
                    Name
                  </label>
                  <div className="relative">
                    <User
                      className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-500"
                      aria-hidden="true"
                    />
                    <input
                      id="c-name"
                      value={cName}
                      onChange={(e) => {
                        setCName(e.target.value);
                        setSuggestOpen(true);
                      }}
                      onFocus={() => setSuggestOpen(true)}
                      onBlur={() => setSuggestOpen(false)}
                      maxLength={80}
                      autoComplete="off"
                      placeholder="Customer name"
                      className={`${INPUT} pl-9`}
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="c-phone" className={LABEL}>
                    Phone
                  </label>
                  <div className="relative">
                    <Phone
                      className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-500"
                      aria-hidden="true"
                    />
                    <input
                      id="c-phone"
                      type="tel"
                      inputMode="tel"
                      value={cPhone}
                      onChange={(e) => {
                        setCPhone(e.target.value);
                        setSuggestOpen(true);
                      }}
                      onFocus={() => setSuggestOpen(true)}
                      onBlur={() => setSuggestOpen(false)}
                      maxLength={20}
                      autoComplete="off"
                      placeholder="09XX XXX XXXX"
                      className={`${INPUT} pl-9`}
                    />
                  </div>
                </div>
                <div className="md:col-span-2 xl:col-span-1">
                  <label htmlFor="c-address" className={LABEL}>
                    Address
                  </label>
                  <div className="relative">
                    <MapPin
                      className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-500"
                      aria-hidden="true"
                    />
                    <input
                      id="c-address"
                      value={cAddress}
                      onChange={(e) => setCAddress(e.target.value)}
                      maxLength={300}
                      autoComplete="off"
                      placeholder="Street, barangay, landmark"
                      className={`${INPUT} pl-9`}
                    />
                  </div>
                </div>
              </div>

              {suggestOpen && matches.length > 0 && (
                <ul
                  onMouseDown={(e) => e.preventDefault()}
                  className="absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-neutral-700 bg-neutral-900 shadow-xl shadow-black/50"
                >
                  {matches.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => pickCustomer(c)}
                        className="flex w-full flex-col items-start px-4 py-2.5 text-left transition hover:bg-neutral-800"
                      >
                        <span className="text-sm font-medium text-neutral-100">{c.name}</span>
                        <span className="text-xs text-neutral-500">
                          {[c.phone, c.address].filter(Boolean).join(" · ") || "No details saved"}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {customerError && (
            <p role="alert" className="mt-3 flex items-center gap-2 text-sm text-red-300">
              <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
              {customerError}
            </p>
          )}
        </div>

        {/* Transaction type */}
        <div className="gp-fade-up grid shrink-0 grid-cols-2 gap-1 rounded-2xl border border-neutral-800 bg-neutral-900 p-1">
          {MODES.map(([key, title, sub]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMode(key)}
              aria-pressed={mode === key}
              className={`rounded-xl px-4 py-2.5 text-left transition ${
                mode === key
                  ? "bg-orange-500 text-white shadow-lg shadow-orange-500/20"
                  : "text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200"
              }`}
            >
              <p className="text-sm font-semibold">{title}</p>
              <p className={`text-xs ${mode === key ? "text-orange-100/80" : "text-neutral-500"}`}>
                {sub}
              </p>
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex w-fit max-w-full flex-wrap gap-1 rounded-xl border border-neutral-800 bg-neutral-900 p-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCat(t.id)}
                aria-pressed={cat === t.id}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  cat === t.id
                    ? "bg-neutral-700 text-white"
                    : "text-neutral-400 hover:text-neutral-200"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-500"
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

        {/* Product grid (scrolls inside this area) */}
        <div className={`min-h-0 flex-1 overflow-y-auto pr-1 ${SCROLL}`}>
          {visible.length === 0 ? (
            <p className="rounded-xl border border-dashed border-neutral-700 py-10 text-center text-sm text-neutral-500">
              No products match.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {visible.map((p) => {
                const inCart = lines
                  .filter((l) => l.kind === "product" && l.productId === p.id)
                  .reduce((s, l) => s + (l.kind === "product" ? l.quantity : 0), 0);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addProduct(p)}
                    className={`relative rounded-2xl border p-4 text-left transition duration-200 hover:-translate-y-0.5 active:scale-[0.99] ${
                      inCart > 0
                        ? "border-orange-500/60 bg-orange-500/10"
                        : "border-neutral-800 bg-neutral-900/60 hover:border-orange-500/40 hover:bg-neutral-900"
                    }`}
                  >
                    {inCart > 0 && (
                      <span className="absolute right-3 top-3 flex size-6 items-center justify-center rounded-full bg-orange-500 text-xs font-bold text-white">
                        {inCart}
                      </span>
                    )}
                    <p className="pr-8 text-sm font-semibold text-neutral-100">{p.name}</p>
                    <p className={`${HEADING} mt-1 text-xl font-semibold tabular-nums text-white`}>
                      {peso2.format(p.price)}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                      <span>
                        {p.kind === "cylinder"
                          ? `${p.stock_full} full · ${p.stock_empty} empty`
                          : `${p.stock_full} in stock`}
                      </span>
                      {p.stock_full === 0 && (
                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-medium text-amber-300">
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
            <div className="mt-5 rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4">
              <h3 className={`${HEADING} text-sm font-semibold text-white`}>Extra charges</h3>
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
                      className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition ${
                        added
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                          : "border-neutral-700 text-neutral-300 hover:border-orange-500/50 hover:bg-orange-500/10 hover:text-orange-200"
                      }`}
                    >
                      {added ? (
                        <Check className="size-4" aria-hidden="true" />
                      ) : (
                        <Plus className="size-4" aria-hidden="true" />
                      )}
                      {c.name}
                      <span className="tabular-nums text-neutral-500">
                        {peso2.format(c.default_price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ================= RIGHT: cart + payment ================= */}
      <form
        action={formAction}
        className="gp-fade-up flex min-h-0 flex-col rounded-2xl border border-neutral-800 bg-neutral-900/60"
      >
        <input type="hidden" name="payload" value={payload} />

        <div className="flex shrink-0 items-center justify-between px-5 pt-5">
          <h2 className={`${HEADING} text-lg font-semibold text-white`}>Current sale</h2>
          {itemCount > 0 && (
            <span className="rounded-full bg-orange-500/15 px-2.5 py-0.5 text-xs font-semibold text-orange-300">
              {itemCount} {itemCount === 1 ? "item" : "items"}
            </span>
          )}
        </div>

        <div className={`min-h-0 flex-1 overflow-y-auto px-5 py-3 ${SCROLL}`}>
          {lines.length === 0 ? (
            <div className="flex h-full min-h-40 flex-col items-center justify-center text-center">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-neutral-800 text-neutral-500">
                <ShoppingCart className="size-6" aria-hidden="true" />
              </div>
              <p className="mt-3 text-sm font-medium text-neutral-300">No items yet</p>
              <p className="text-xs text-neutral-500">Tap a product to add it</p>
            </div>
          ) : (
            <ul className="divide-y divide-neutral-800">
              {lines.map((l, idx) => {
                if (l.kind === "charge") {
                  const c = chargeById.get(l.chargeId);
                  if (!c) return null;
                  return (
                    <li key={`c:${l.chargeId}`} className="py-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-neutral-100">{c.name}</p>
                          <p className="text-xs text-neutral-500">Extra charge</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeLine(idx)}
                          aria-label={`Remove ${c.name}`}
                          className="rounded-md p-1.5 text-neutral-500 transition hover:bg-red-500/10 hover:text-red-400"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="relative mt-2">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-neutral-500">
                          ₱
                        </span>
                        <input
                          inputMode="decimal"
                          value={l.amount}
                          onChange={(e) => setChargeAmount(idx, e.target.value)}
                          aria-label={`${c.name} amount`}
                          className={`${INPUT} h-10 pl-7 tabular-nums`}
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
                    className="py-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-neutral-100">{p.name}</p>
                      <button
                        type="button"
                        onClick={() => removeLine(idx)}
                        aria-label={`Remove ${p.name}`}
                        className="rounded-md p-1.5 text-neutral-500 transition hover:bg-red-500/10 hover:text-red-400"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </div>

                    {p.kind === "cylinder" ? (
                      <select
                        value={l.saleType}
                        onChange={(e) => changeType(idx, e.target.value as ProductSaleType)}
                        aria-label={`Sale type for ${p.name}`}
                        className={`${SELECT} mt-2`}
                      >
                        {CYLINDER_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {SALE_TYPE_LABEL[t]}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <p className="mt-1 text-xs text-neutral-500">Accessory</p>
                    )}

                    {l.saleType === "exchange" && (
                      <div className="mt-2">
                        <label className="text-xs font-medium text-neutral-400">
                          Empty received
                        </label>
                        <select
                          value={l.returnedProductId ?? p.id}
                          onChange={(e) => setReturned(idx, e.target.value)}
                          aria-label={`Empty cylinder returned for ${p.name}`}
                          className={`${SELECT} mt-1`}
                        >
                          {products
                            .filter((x) => x.kind === "cylinder" && canExchange(p, x))
                            .map((x) => (
                              <option key={x.id} value={x.id}>
                                {x.name}
                              </option>
                            ))}
                        </select>
                        <label className="mt-2 flex items-center justify-between gap-3 text-xs font-medium text-neutral-400">
                          Not returned yet (borrowed)
                          <input
                            type="number"
                            min={0}
                            max={l.quantity}
                            value={l.borrowed ?? 0}
                            onChange={(e) =>
                              setBorrowed(
                                idx,
                                Math.max(0, Math.min(l.quantity, Math.trunc(Number(e.target.value) || 0))),
                              )
                            }
                            className={`${SELECT} w-20`}
                          />
                        </label>
                      </div>
                    )}

                    {l.saleType === "new" && p.deposit > 0 && (
                      <p className="mt-1.5 text-xs text-neutral-500">
                        Includes {peso2.format(p.deposit)} deposit each
                      </p>
                    )}
                    {over && (
                      <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-red-400">
                        <AlertCircle className="size-3.5" aria-hidden="true" />
                        Only {p.stock_full} in stock
                      </p>
                    )}

                    <div className="mt-2.5 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-lg border border-neutral-700">
                        <button
                          type="button"
                          onClick={() => setQty(idx, l.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="flex size-9 items-center justify-center text-neutral-300 transition hover:bg-neutral-800"
                        >
                          <Minus className="size-3.5" aria-hidden="true" />
                        </button>
                        <span className="w-8 text-center text-sm font-semibold tabular-nums text-white">
                          {l.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQty(idx, l.quantity + 1)}
                          aria-label="Increase quantity"
                          className="flex size-9 items-center justify-center text-neutral-300 transition hover:bg-neutral-800"
                        >
                          <Plus className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <p className="text-sm font-semibold tabular-nums text-white">
                        {peso2.format(lineTotal(p, l.saleType, l.quantity))}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Payment (always visible) */}
        <div className={`max-h-[65%] shrink-0 overflow-y-auto border-t border-neutral-800 px-5 pb-5 pt-4 ${SCROLL}`}>
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-medium text-neutral-400">Total</span>
            <span className={`${HEADING} text-3xl font-semibold tracking-tight tabular-nums text-white`}>
              {peso2.format(total)}
            </span>
          </div>

          <div role="group" aria-label="Payment method" className="mt-3 grid grid-cols-5 gap-1">
            {METHODS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={method === key}
                onClick={() => setMethod(key)}
                className={`h-10 rounded-lg text-xs font-semibold transition ${
                  method === key
                    ? "bg-orange-500 text-white"
                    : "border border-neutral-700 text-neutral-300 hover:bg-neutral-800"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {usesCash && (
            <>
          <label className="mt-3 block text-sm font-medium text-neutral-300" htmlFor="tendered">
            {method === "utang" ? "Cash paid now (optional)" : "Cash received"}
          </label>
          <div className="relative mt-1.5">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-neutral-500">
              ₱
            </span>
            <input
              id="tendered"
              inputMode="decimal"
              autoComplete="off"
              value={tendered}
              onChange={(e) => setTendered(e.target.value.replace(/[^0-9.]/g, ""))}
              placeholder="0.00"
              className={`${INPUT} h-12 pl-7 text-lg tabular-nums`}
            />
          </div>

          {method !== "utang" && suggestions.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {suggestions.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setTendered(String(v))}
                  className="rounded-lg border border-neutral-700 px-3 py-1.5 text-xs font-medium tabular-nums text-neutral-300 transition hover:border-orange-500/50 hover:bg-orange-500/10 hover:text-orange-200"
                >
                  {v === cashDue ? "Exact" : peso2.format(v).replace(".00", "")}
                </button>
              ))}
            </div>
          )}

            </>
          )}

          {(method === "gcash" || split) && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {split && (
                <input inputMode="decimal" value={gcash} aria-label="GCash amount" placeholder="GCash ₱"
                  onChange={(e) => setGcash(e.target.value.replace(/[^0-9.]/g, ""))} className={INPUT} />
              )}
              <input value={gcashRef} maxLength={60} aria-label="GCash name" placeholder="GCash name"
                onChange={(e) => setGcashRef(e.target.value)}
                className={`${INPUT} ${split ? "" : "col-span-2"}`} />
            </div>
          )}

          {(method === "cheque" || split) && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              {split && (
                <input inputMode="decimal" value={chequeAmt} aria-label="Cheque amount" placeholder="Cheque ₱"
                  onChange={(e) => setChequeAmt(e.target.value.replace(/[^0-9.]/g, ""))} className={INPUT} />
              )}
              <input value={chequeNo} maxLength={40} aria-label="Cheque number" placeholder="Cheque no."
                onChange={(e) => setChequeNo(e.target.value)} className={INPUT} />
              <input value={bank} maxLength={60} aria-label="Bank" placeholder="Bank"
                onChange={(e) => setBank(e.target.value)} className={INPUT} />
              <input type="date" value={chequeDate} aria-label="Cheque date"
                onChange={(e) => setChequeDate(e.target.value)} className={INPUT} />
            </div>
          )}

          {split && total > 0 && short > 0 && (
            <label className="mt-3 flex items-center gap-2 text-sm text-neutral-300">
              <input type="checkbox" checked={splitCredit}
                onChange={(e) => setSplitCredit(e.target.checked)} className="size-4 accent-orange-500" />
              Put {peso2.format(short)} on utang (A/R)
            </label>
          )}

          {total > 0 && usesCash && (tendered !== "" || short === 0 || method === "utang") && (
            <div
              className={`mt-3 flex items-center justify-between rounded-xl border px-3 py-2.5 text-sm font-medium ${
                enough
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-red-500/30 bg-red-500/10 text-red-300"
              }`}
            >
              <span>{short > 0 ? (allowCredit ? "Utang" : "Short by") : "Change due"}</span>
              <span className="tabular-nums">{peso2.format(short > 0 ? short : change)}</span>
            </div>
          )}

          {paymentError && total > 0 && (
            <p role="alert" className="mt-2 text-sm text-red-300">{paymentError}</p>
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
              className="mt-3 flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-300"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {state.error}
            </p>
          )}

          <button
            type="submit"
            disabled={!canSubmit}
            className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 text-base font-semibold text-white shadow-lg shadow-orange-500/20 transition hover:bg-orange-400 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-neutral-800 disabled:text-neutral-500 disabled:shadow-none"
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