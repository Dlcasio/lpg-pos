"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type CatalogState = { error: string | null; ok: boolean };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail = (error: string): CatalogState => ({ error, ok: false });
const success = (): CatalogState => {
  revalidatePath("/sales/catalog");
  revalidatePath("/sales/new");
  return { error: null, ok: true };
};

function text(fd: FormData, key: string, max: number) {
  return String(fd.get(key) ?? "").trim().slice(0, max);
}
/** null = empty, NaN = not a number */
function num(fd: FormData, key: string): number | null {
  const raw = String(fd.get(key) ?? "").trim();
  return raw === "" ? null : Number(raw);
}
const dupMessage = (code?: string) =>
  code === "23505" ? "That name already exists." : "Could not save. Please try again.";

export async function saveCategory(_p: CatalogState, fd: FormData): Promise<CatalogState> {
  const ctx = await requireRole(["owner"]);
  const id = text(fd, "id", 40);
  const name = text(fd, "name", 40);
  if (!name) return fail("Enter a category name.");
  if (id && !UUID.test(id)) return fail("Invalid category.");

  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("categories").update({ name }).eq("id", id)
    : await supabase.from("categories").insert({ store_id: ctx.profile.storeId, name });
  if (error) return fail(dupMessage(error.code));
  return success();
}

export async function saveCharge(_p: CatalogState, fd: FormData): Promise<CatalogState> {
  const ctx = await requireRole(["owner"]);
  const id = text(fd, "id", 40);
  const name = text(fd, "name", 40);
  const price = num(fd, "default_price") ?? 0;
  if (!name) return fail("Enter a name.");
  if (!Number.isFinite(price) || price < 0 || price > 100000) {
    return fail("Enter a valid default price.");
  }
  if (id && !UUID.test(id)) return fail("Invalid charge.");

  const supabase = await createClient();
  const row = { name, default_price: price };
  const { error } = id
    ? await supabase.from("charges").update(row).eq("id", id)
    : await supabase.from("charges").insert({ ...row, store_id: ctx.profile.storeId });
  if (error) return fail(dupMessage(error.code));
  return success();
}

export async function saveProduct(_p: CatalogState, fd: FormData): Promise<CatalogState> {
  const ctx = await requireRole(["owner"]);
  const id = text(fd, "id", 40);
  const name = text(fd, "name", 60);
  const kind = text(fd, "kind", 12);
  if (!name) return fail("Enter a product name.");
  if (kind !== "cylinder" && kind !== "accessory") return fail("Choose a product type.");
  if (id && !UUID.test(id)) return fail("Invalid product.");

  const price = num(fd, "price");
  if (price === null || !Number.isFinite(price) || price < 0 || price > 1_000_000) {
    return fail("Enter a valid price.");
  }

  const cyl = kind === "cylinder";
  const deposit = cyl ? (num(fd, "deposit") ?? 0) : 0;
  const sizeKg = cyl ? num(fd, "size_kg") : null;
  const stockFull = num(fd, "stock_full") ?? 0;
  const stockEmpty = cyl ? (num(fd, "stock_empty") ?? 0) : 0;

  for (const v of [deposit, stockFull, stockEmpty]) {
    if (!Number.isFinite(v) || v < 0) return fail("Numbers can't be negative.");
  }
  if (sizeKg !== null && (!Number.isFinite(sizeKg) || sizeKg <= 0)) {
    return fail("Enter a valid cylinder size.");
  }

  const catRaw = text(fd, "category_id", 40);
  const row = {
    name,
    kind,
    size_kg: sizeKg,
    price,
    deposit,
    stock_full: Math.trunc(stockFull),
    stock_empty: Math.trunc(stockEmpty),
    category_id: UUID.test(catRaw) ? catRaw : null,
  };

  const supabase = await createClient();
  const { error } = id
    ? await supabase
        .from("products")
        .update({ ...row, updated_at: new Date().toISOString() })
        .eq("id", id)
    : await supabase.from("products").insert({ ...row, store_id: ctx.profile.storeId });
  if (error) return fail("Could not save. Please try again.");
  return success();
}

export async function setActive(fd: FormData): Promise<void> {
  await requireRole(["owner"]);
  const table = String(fd.get("table") ?? "");
  const id = String(fd.get("id") ?? "");
  const active = fd.get("active") === "true";
  if (!["categories", "products", "charges"].includes(table) || !UUID.test(id)) return;

  const supabase = await createClient();
  await supabase.from(table).update({ is_active: active }).eq("id", id);
  success();
}