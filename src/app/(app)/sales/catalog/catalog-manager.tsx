"use client";

import { useActionState, useEffect, useState, type ReactNode } from "react";
import { AlertCircle, Loader2, Pencil, Plus } from "lucide-react";
import {
  saveCategory,
  saveCharge,
  saveProduct,
  setActive,
  type CatalogState,
} from "@/app/(app)/sales/catalog/actions";
import { peso2 } from "@/lib/format";

export type CatCategory = { id: string; name: string; is_active: boolean };
export type CatCharge = {
  id: string;
  name: string;
  default_price: number;
  is_active: boolean;
};
export type CatProduct = {
  id: string;
  name: string;
  kind: "cylinder" | "accessory";
  size_kg: number | null;
  price: number;
  deposit: number;
  stock_full: number;
  stock_empty: number;
  category_id: string | null;
  is_active: boolean;
};

type Tab = "products" | "categories" | "charges";
type Action = (prev: CatalogState, fd: FormData) => Promise<CatalogState>;

const INPUT =
  "h-11 w-full rounded-xl border border-neutral-800 bg-neutral-900 px-3 text-sm text-neutral-100 outline-none transition placeholder:text-neutral-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 disabled:opacity-50 [color-scheme:dark]";
const LABEL = "mb-1.5 block text-xs font-medium text-neutral-400";

/* ---------- shared pieces ---------- */

function EditorForm({
  action,
  onDone,
  children,
}: {
  action: Action;
  onDone: () => void;
  children: ReactNode;
}) {
  const [state, formAction, pending] = useActionState<CatalogState, FormData>(action, {
    error: null,
    ok: false,
  });

  useEffect(() => {
    if (state.ok) onDone();
  }, [state.ok, onDone]);

  return (
    <form
      action={formAction}
      className="gp-fade-up rounded-xl border border-orange-500/30 bg-orange-500/5 p-4"
    >
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
      {state.error && (
        <p role="alert" className="mt-3 flex items-start gap-2 text-sm text-red-300">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {state.error}
        </p>
      )}
      <div className="mt-4 flex gap-2">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-orange-500 px-5 text-sm font-semibold text-white transition hover:bg-orange-400 disabled:opacity-60"
        >
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          Save
        </button>
        <button
          type="button"
          onClick={onDone}
          className="inline-flex h-11 items-center rounded-xl border border-neutral-700 px-5 text-sm font-medium text-neutral-200 transition hover:bg-neutral-800"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={wide ? "sm:col-span-2" : ""}>
      <span className={LABEL}>{label}</span>
      {children}
    </label>
  );
}

function ActiveToggle({
  table,
  id,
  active,
}: {
  table: "categories" | "products" | "charges";
  id: string;
  active: boolean;
}) {
  return (
    <form action={setActive}>
      <input type="hidden" name="table" value={table} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="active" value={String(!active)} />
      <button
        type="submit"
        className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-400 transition hover:bg-neutral-800 hover:text-white"
      >
        {active ? "Disable" : "Enable"}
      </button>
    </form>
  );
}

function Row({
  title,
  meta,
  active,
  onEdit,
  toggle,
}: {
  title: string;
  meta: string;
  active: boolean;
  onEdit: () => void;
  toggle: ReactNode;
}) {
  return (
    <li className="gp-fade-up flex items-center gap-3 py-3.5">
      <div className="min-w-0 flex-1">
        <p className={`truncate text-sm font-semibold ${active ? "text-neutral-100" : "text-neutral-500"}`}>
          {title}
          {!active && (
            <span className="ml-2 rounded-full bg-neutral-800 px-2 py-0.5 text-xs font-medium text-neutral-400">
              Disabled
            </span>
          )}
        </p>
        <p className="truncate text-xs text-neutral-500">{meta}</p>
      </div>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${title}`}
        className="rounded-lg p-2 text-neutral-400 transition hover:bg-neutral-800 hover:text-white"
      >
        <Pencil className="size-4" aria-hidden="true" />
      </button>
      {toggle}
    </li>
  );
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-11 items-center gap-2 rounded-xl bg-orange-500 px-5 text-sm font-semibold text-white shadow-lg shadow-orange-500/20 transition hover:bg-orange-400 active:scale-[0.98]"
    >
      <Plus className="size-4" aria-hidden="true" />
      {label}
    </button>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <p className="rounded-xl border border-dashed border-neutral-700 py-10 text-center text-sm text-neutral-500">
      {text}
    </p>
  );
}

/* ---------- forms ---------- */

function CategoryForm({ item, onDone }: { item?: CatCategory; onDone: () => void }) {
  return (
    <EditorForm action={saveCategory} onDone={onDone}>
      {item && <input type="hidden" name="id" value={item.id} />}
      <Field label="Category name" wide>
        <input
          name="name"
          required
          maxLength={40}
          defaultValue={item?.name}
          placeholder="e.g. Cylinders, Optionals"
          className={INPUT}
        />
      </Field>
    </EditorForm>
  );
}

function ChargeForm({ item, onDone }: { item?: CatCharge; onDone: () => void }) {
  return (
    <EditorForm action={saveCharge} onDone={onDone}>
      {item && <input type="hidden" name="id" value={item.id} />}
      <Field label="Name">
        <input
          name="name"
          required
          maxLength={40}
          defaultValue={item?.name}
          placeholder="e.g. Delivery fee"
          className={INPUT}
        />
      </Field>
      <Field label="Default price (₱)">
        <input
          name="default_price"
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          defaultValue={item?.default_price ?? ""}
          placeholder="0.00"
          className={INPUT}
        />
      </Field>
    </EditorForm>
  );
}

function ProductForm({
  item,
  categories,
  onDone,
}: {
  item?: CatProduct;
  categories: CatCategory[];
  onDone: () => void;
}) {
  const [kind, setKind] = useState<"cylinder" | "accessory">(item?.kind ?? "cylinder");
  const cyl = kind === "cylinder";

  return (
    <EditorForm action={saveProduct} onDone={onDone}>
      {item && <input type="hidden" name="id" value={item.id} />}
      <input type="hidden" name="kind" value={kind} />

      <Field label="Name" wide>
        <input
          name="name"
          required
          maxLength={60}
          defaultValue={item?.name}
          placeholder="e.g. 11 kg Standard"
          className={INPUT}
        />
      </Field>

      <Field label="Type">
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as "cylinder" | "accessory")}
          disabled={!!item}
          className={INPUT}
        >
          <option value="cylinder">Cylinder (exchange / new / refill)</option>
          <option value="accessory">Item (regulator, hose…)</option>
        </select>
      </Field>

      <Field label="Category">
        <select name="category_id" defaultValue={item?.category_id ?? ""} className={INPUT}>
          <option value="">No category</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.is_active ? "" : " (disabled)"}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Price (₱)">
        <input
          name="price"
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          required
          defaultValue={item?.price ?? ""}
          className={INPUT}
        />
      </Field>

      {cyl ? (
        <>
          <Field label="Deposit for new cylinder (₱)">
            <input
              name="deposit"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              defaultValue={item?.deposit ?? 0}
              className={INPUT}
            />
          </Field>
          <Field label="Size (kg)">
            <input
              name="size_kg"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.1"
              defaultValue={item?.size_kg ?? ""}
              className={INPUT}
            />
          </Field>
          <Field label="Full cylinders in stock">
            <input
              name="stock_full"
              type="number"
              min="0"
              step="1"
              defaultValue={item?.stock_full ?? 0}
              className={INPUT}
            />
          </Field>
          <Field label="Empty cylinders in stock">
            <input
              name="stock_empty"
              type="number"
              min="0"
              step="1"
              defaultValue={item?.stock_empty ?? 0}
              className={INPUT}
            />
          </Field>
        </>
      ) : (
        <Field label="In stock">
          <input
            name="stock_full"
            type="number"
            min="0"
            step="1"
            defaultValue={item?.stock_full ?? 0}
            className={INPUT}
          />
        </Field>
      )}
    </EditorForm>
  );
}

/* ---------- main ---------- */

export function CatalogManager({
  categories,
  products,
  charges,
}: {
  categories: CatCategory[];
  products: CatProduct[];
  charges: CatCharge[];
}) {
  const [tab, setTab] = useState<Tab>("products");
  const [editing, setEditing] = useState<string | null>(null); // "new" or an id

  const close = () => setEditing(null);
  const go = (t: Tab) => {
    setTab(t);
    setEditing(null);
  };
  const catName = new Map(categories.map((c) => [c.id, c.name]));

  const TABS: { id: Tab; label: string; count: number }[] = [
    { id: "products", label: "Products", count: products.length },
    { id: "categories", label: "Categories", count: categories.length },
    { id: "charges", label: "Extra charges", count: charges.length },
  ];

  return (
    <div className="gp-fade-up rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          className="inline-flex w-fit flex-wrap gap-1 rounded-xl border border-neutral-800 bg-neutral-900 p-1"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => go(t.id)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                tab === t.id
                  ? "bg-orange-500 text-white"
                  : "text-neutral-400 hover:text-neutral-100"
              }`}
            >
              {t.label}
              <span className={`ml-1.5 text-xs ${tab === t.id ? "text-orange-100/80" : "text-neutral-500"}`}>
                {t.count}
              </span>
            </button>
          ))}
        </div>
        {editing !== "new" && (
          <AddButton
            label={
              tab === "products" ? "Add product" : tab === "categories" ? "Add category" : "Add charge"
            }
            onClick={() => setEditing("new")}
          />
        )}
      </div>

      <div className="mt-4 space-y-3">
        {editing === "new" && tab === "products" && (
          <ProductForm categories={categories} onDone={close} />
        )}
        {editing === "new" && tab === "categories" && <CategoryForm onDone={close} />}
        {editing === "new" && tab === "charges" && <ChargeForm onDone={close} />}

        {tab === "products" &&
          (products.length === 0 ? (
            <Empty text="No products yet. Add your first one." />
          ) : (
            <ul className="divide-y divide-neutral-800">
              {products.map((p) =>
                editing === p.id ? (
                  <li key={p.id} className="py-3">
                    <ProductForm item={p} categories={categories} onDone={close} />
                  </li>
                ) : (
                  <Row
                    key={p.id}
                    title={p.name}
                    active={p.is_active}
                    meta={[
                      (p.category_id && catName.get(p.category_id)) || "No category",
                      peso2.format(p.price),
                      p.kind === "cylinder"
                        ? `deposit ${peso2.format(p.deposit)} · ${p.stock_full} full / ${p.stock_empty} empty`
                        : `${p.stock_full} in stock`,
                    ].join(" · ")}
                    onEdit={() => setEditing(p.id)}
                    toggle={<ActiveToggle table="products" id={p.id} active={p.is_active} />}
                  />
                ),
              )}
            </ul>
          ))}

        {tab === "categories" &&
          (categories.length === 0 ? (
            <Empty text="No categories yet. Examples: Cylinders, Optionals." />
          ) : (
            <ul className="divide-y divide-neutral-800">
              {categories.map((c) =>
                editing === c.id ? (
                  <li key={c.id} className="py-3">
                    <CategoryForm item={c} onDone={close} />
                  </li>
                ) : (
                  <Row
                    key={c.id}
                    title={c.name}
                    active={c.is_active}
                    meta={`${products.filter((p) => p.category_id === c.id).length} products`}
                    onEdit={() => setEditing(c.id)}
                    toggle={<ActiveToggle table="categories" id={c.id} active={c.is_active} />}
                  />
                ),
              )}
            </ul>
          ))}

        {tab === "charges" &&
          (charges.length === 0 ? (
            <Empty text="No extra charges yet. Example: Delivery fee." />
          ) : (
            <ul className="divide-y divide-neutral-800">
              {charges.map((c) =>
                editing === c.id ? (
                  <li key={c.id} className="py-3">
                    <ChargeForm item={c} onDone={close} />
                  </li>
                ) : (
                  <Row
                    key={c.id}
                    title={c.name}
                    active={c.is_active}
                    meta={`Default ${peso2.format(c.default_price)} · editable at the counter`}
                    onEdit={() => setEditing(c.id)}
                    toggle={<ActiveToggle table="charges" id={c.id} active={c.is_active} />}
                  />
                ),
              )}
            </ul>
          ))}
      </div>
    </div>
  );
}
