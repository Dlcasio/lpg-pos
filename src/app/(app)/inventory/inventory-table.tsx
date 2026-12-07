"use client";

import { useActionState, useEffect, useState } from "react";
import { AlertCircle, Loader2, Search, SlidersHorizontal, X } from "lucide-react";
import { adjustStock, type StockState } from "@/app/(app)/inventory/actions";
import type { Product } from "@/lib/sales";
import { LOW_STOCK, stockLevel } from "@/lib/inventory";

type Mode = "restock" | "receive" | "correction";

const INPUT =
  "h-10 w-full rounded-xl border border-white/10 bg-neutral-950 px-3 text-sm text-neutral-100 outline-none transition placeholder:text-neutral-600 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/20";

const BADGE = {
  out: { label: "Out of stock", cls: "bg-red-500/10 text-red-300 ring-red-500/20", bar: "bg-red-400" },
  low: { label: "Low", cls: "bg-amber-500/10 text-amber-300 ring-amber-500/20", bar: "bg-amber-400" },
  ok: { label: "In stock", cls: "bg-emerald-500/10 text-emerald-300 ring-emerald-500/20", bar: "bg-emerald-400" },
} as const;

export function InventoryTable({
  products,
  canEdit,
}: {
  products: Product[];
  canEdit: boolean;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "low" | "out">("all");
  const [target, setTarget] = useState<Product | null>(null);

  const visible = products.filter((p) => {
    if (!p.name.toLowerCase().includes(query.trim().toLowerCase())) return false;
    if (filter === "out") return p.stock_full === 0;
    if (filter === "low") return p.stock_full > 0 && p.stock_full <= LOW_STOCK;
    return true;
  });

  const FILTERS = [
    ["all", "All"],
    ["low", "Low stock"],
    ["out", "Out of stock"],
  ] as const;

  const cols = canEdit
    ? "grid-cols-[1fr_5rem_5rem_7.5rem_5.5rem]"
    : "grid-cols-[1fr_5rem_5rem_7.5rem]";

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-fit flex-wrap gap-1 rounded-xl bg-neutral-950 p-1 ring-1 ring-white/10">
          {FILTERS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              aria-pressed={filter === key}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                filter === key
                  ? "bg-orange-500 text-white shadow-sm"
                  : "text-neutral-400 hover:text-neutral-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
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

      {visible.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-white/10 py-10 text-center text-sm text-neutral-500">
          No products match.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <div className="min-w-[36rem]">
            <div
              className={`grid gap-3 px-3 pb-2 text-xs font-medium uppercase tracking-wide text-neutral-500 ${cols}`}
            >
              <span>Product</span>
              <span className="text-right">Full</span>
              <span className="text-right">Empty</span>
              <span>Status</span>
              {canEdit && <span />}
            </div>
            <ul className="divide-y divide-white/5">
              {visible.map((p) => {
                const b = BADGE[stockLevel(p.stock_full)];
                const total = p.stock_full + p.stock_empty;
                const pct = total > 0 ? Math.round((p.stock_full / total) * 100) : 0;
                return (
                  <li
                    key={p.id}
                    className={`grid items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-white/[0.03] ${cols}`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-neutral-100">{p.name}</p>
                      {p.kind === "cylinder" ? (
                        <div className="mt-1.5 flex items-center gap-2">
                          <div
                            className="h-1 w-24 overflow-hidden rounded-full bg-white/10"
                            role="img"
                            aria-label={`${pct}% of cylinders are full`}
                          >
                            <div className={`h-full ${b.bar}`} style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-xs text-neutral-500">{pct}% full</span>
                        </div>
                      ) : (
                        <p className="text-xs text-neutral-500">Accessory</p>
                      )}
                    </div>
                    <p className="text-right text-base font-semibold tabular-nums text-white">
                      {p.stock_full}
                    </p>
                    <p className="text-right text-sm tabular-nums text-neutral-400">
                      {p.kind === "cylinder" ? p.stock_empty : "—"}
                    </p>
                    <span
                      className={`w-fit rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${b.cls}`}
                    >
                      {b.label}
                    </span>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => setTarget(p)}
                        className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-xs font-medium text-neutral-200 transition hover:border-orange-500/50 hover:bg-orange-500/10 hover:text-orange-300"
                      >
                        <SlidersHorizontal className="size-3.5" aria-hidden="true" />
                        Adjust
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      {target && (
        <AdjustDialog key={target.id} product={target} onClose={() => setTarget(null)} />
      )}
    </>
  );
}

function AdjustDialog({ product: p, onClose }: { product: Product; onClose: () => void }) {
  const isCylinder = p.kind === "cylinder";
  const [mode, setMode] = useState<Mode>(isCylinder ? "restock" : "receive");
  const [qty, setQty] = useState("");
  const [fullStr, setFullStr] = useState("");
  const [emptyStr, setEmptyStr] = useState("");
  const [reason, setReason] = useState("");
  const [state, formAction, pending] = useActionState<StockState, FormData>(adjustStock, {
    error: null,
  });

  useEffect(() => {
    if (state.done) onClose();
  }, [state.done, onClose]);

  const q = Math.max(0, Math.floor(Number(qty) || 0));
  const fullDelta =
    mode === "restock" || mode === "receive" ? q : Math.trunc(Number(fullStr) || 0);
  const emptyDelta =
    mode === "restock"
      ? -q
      : mode === "receive"
        ? 0
        : isCylinder
          ? Math.trunc(Number(emptyStr) || 0)
          : 0;

  const newFull = p.stock_full + fullDelta;
  const newEmpty = p.stock_empty + emptyDelta;
  const negative = newFull < 0 || newEmpty < 0;
  const nothing = fullDelta === 0 && emptyDelta === 0;
  const needsReason = mode === "correction" && !reason.trim();
  const canSave = !negative && !nothing && !needsReason && !pending;

  const MODES: { key: Mode; label: string; hint: string }[] = [
    ...(isCylinder
      ? [
          {
            key: "restock" as const,
            label: "Restock",
            hint: "Empties go back to the supplier, full cylinders come in",
          },
        ]
      : []),
    { key: "receive", label: "Add full", hint: "New full stock received, empties unchanged" },
    { key: "correction", label: "Correction", hint: "Fix a miscount (needs a reason)" },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={`Adjust stock for ${p.name}`}
    >
      <form
        action={formAction}
        className="w-full max-w-md rounded-2xl border border-white/10 bg-neutral-900 p-5 text-neutral-100 shadow-2xl"
      >
        <input type="hidden" name="productId" value={p.id} />
        <input type="hidden" name="kind" value={mode} />
        <input type="hidden" name="fullDelta" value={fullDelta} />
        <input type="hidden" name="emptyDelta" value={emptyDelta} />

        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-white">Adjust stock</h2>
            <p className="text-sm text-neutral-400">{p.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-1 text-neutral-500 transition hover:bg-white/10 hover:text-neutral-200"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-1 rounded-xl bg-neutral-950 p-1 ring-1 ring-white/10">
          {MODES.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setMode(m.key)}
              aria-pressed={mode === m.key}
              className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                mode === m.key
                  ? "bg-orange-500 text-white shadow-sm"
                  : "text-neutral-400 hover:text-neutral-100"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-neutral-500">
          {MODES.find((m) => m.key === mode)?.hint}
        </p>

        {mode === "correction" ? (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-neutral-400" htmlFor="full-delta">
                Full (+/−)
              </label>
              <input
                id="full-delta"
                inputMode="numeric"
                value={fullStr}
                onChange={(e) => setFullStr(e.target.value.replace(/[^0-9-]/g, ""))}
                placeholder="0"
                className={`${INPUT} mt-1 tabular-nums`}
              />
            </div>
            {isCylinder && (
              <div>
                <label className="text-xs font-medium text-neutral-400" htmlFor="empty-delta">
                  Empty (+/−)
                </label>
                <input
                  id="empty-delta"
                  inputMode="numeric"
                  value={emptyStr}
                  onChange={(e) => setEmptyStr(e.target.value.replace(/[^0-9-]/g, ""))}
                  placeholder="0"
                  className={`${INPUT} mt-1 tabular-nums`}
                />
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4">
            <label className="text-xs font-medium text-neutral-400" htmlFor="qty">
              Quantity
            </label>
            <input
              id="qty"
              inputMode="numeric"
              autoComplete="off"
              value={qty}
              onChange={(e) => setQty(e.target.value.replace(/[^0-9]/g, ""))}
              placeholder="0"
              className={`${INPUT} mt-1 h-11 text-base tabular-nums`}
            />
          </div>
        )}

        {mode === "correction" && (
          <input
            name="reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={200}
            placeholder="Reason (required)"
            aria-label="Reason"
            className={`${INPUT} mt-3`}
          />
        )}

        <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-neutral-950 p-3 text-sm ring-1 ring-white/5">
          <div>
            <p className="text-xs text-neutral-500">Full</p>
            <p className="tabular-nums text-neutral-300">
              {p.stock_full} → <span className="font-semibold text-white">{newFull}</span>
            </p>
          </div>
          {isCylinder && (
            <div>
              <p className="text-xs text-neutral-500">Empty</p>
              <p className="tabular-nums text-neutral-300">
                {p.stock_empty} → <span className="font-semibold text-white">{newEmpty}</span>
              </p>
            </div>
          )}
        </div>

        {negative && (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-red-500/10 px-3 py-2.5 text-sm text-red-300">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            Stock can&apos;t go below zero.
          </p>
        )}
        {state.error && (
          <p
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl bg-red-500/10 px-3 py-2.5 text-sm text-red-300"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {state.error}
          </p>
        )}

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 flex-1 items-center justify-center rounded-xl border border-white/10 text-sm font-medium text-neutral-200 transition hover:bg-white/5"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canSave}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-orange-500 text-sm font-semibold text-white transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-neutral-500"
          >
            {pending ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Saving…
              </>
            ) : (
              "Save"
            )}
          </button>
        </div>
      </form>
    </div>
  );
}