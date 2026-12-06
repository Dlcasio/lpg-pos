import Link from "next/link";
import { ArrowLeft, Package } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { streamed } from "@/components/streamed";
import { NewSaleForm } from "@/app/(app)/sales/new/new-sale-form";
import type { Category, Charge, Product } from "@/lib/sales";

export default streamed(async function NewSalePage() {
  await requireRole(["owner", "cashier"]);

  const supabase = await createClient();
  const [prodRes, catRes, chargeRes] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, kind, size_kg, price, deposit, stock_full, stock_empty, category_id")
      .eq("is_active", true)
      .order("kind", { ascending: false })
      .order("size_kg", { ascending: true, nullsFirst: false })
      .order("name"),
    supabase.from("categories").select("id, name").eq("is_active", true).order("name"),
    supabase
      .from("charges")
      .select("id, name, default_price")
      .eq("is_active", true)
      .order("name"),
  ]);

  const products = ((prodRes.data ?? []) as Product[]).map((p) => ({
    ...p,
    price: Number(p.price),
    deposit: Number(p.deposit),
    size_kg: p.size_kg === null ? null : Number(p.size_kg),
  }));
  const categories = (catRes.data ?? []) as Category[];
  const charges = ((chargeRes.data ?? []) as Charge[]).map((c) => ({
    ...c,
    default_price: Number(c.default_price),
  }));

  return (
    <div className="mx-auto max-w-6xl pb-10">
      <div className="gp-fade-up">
        <Link
          href="/sales"
          className="inline-flex items-center gap-1 text-sm text-neutral-500 transition hover:text-neutral-800"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Sales
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-neutral-900 sm:text-3xl">
          New sale
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          Tap a product to add it, add any extra charges, then take payment.
        </p>
      </div>

      <div className="mt-6">
        {prodRes.error ? (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            Couldn&apos;t load products. Please refresh the page.
          </p>
        ) : products.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl border border-neutral-200 bg-white py-14 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-orange-50 text-orange-600">
              <Package className="size-5" aria-hidden="true" />
            </div>
            <p className="mt-4 text-sm font-medium text-neutral-900">No products yet</p>
            <p className="mt-1 max-w-sm text-sm text-neutral-500">
              Add products in the catalog first.
            </p>
            <Link
              href="/sales/catalog"
              className="mt-5 inline-flex h-10 items-center rounded-xl bg-orange-600 px-4 text-sm font-medium text-white transition hover:bg-orange-700"
            >
              Open catalog
            </Link>
          </div>
        ) : (
          <NewSaleForm products={products} categories={categories} charges={charges} />
        )}
      </div>
    </div>
  );
});