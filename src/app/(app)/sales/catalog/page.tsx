import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { streamed } from "@/components/streamed";
import {
  CatalogManager,
  type CatCategory,
  type CatCharge,
  type CatProduct,
} from "@/app/(app)/sales/catalog/catalog-manager";

export default streamed(async function CatalogPage() {
  await requireRole(["owner"]);

  const supabase = await createClient();
  const [cats, prods, chgs] = await Promise.all([
    supabase.from("categories").select("id, name, is_active").order("name"),
    supabase
      .from("products")
      .select("id, name, kind, size_kg, price, deposit, stock_full, stock_empty, category_id, is_active")
      .order("kind", { ascending: false })
      .order("name"),
    supabase.from("charges").select("id, name, default_price, is_active").order("name"),
  ]);

  const categories = (cats.data ?? []) as CatCategory[];
  const products = ((prods.data ?? []) as CatProduct[]).map((p) => ({
    ...p,
    price: Number(p.price),
    deposit: Number(p.deposit),
    size_kg: p.size_kg === null ? null : Number(p.size_kg),
  }));
  const charges = ((chgs.data ?? []) as CatCharge[]).map((c) => ({
    ...c,
    default_price: Number(c.default_price),
  }));

  return (
    <div className="mx-auto max-w-4xl pb-10">
      <div className="gp-fade-up">
        <Link
          href="/sales"
          className="inline-flex items-center gap-1 text-sm text-neutral-500 transition hover:text-neutral-800"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Sales
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-neutral-900 sm:text-3xl">
          Catalog
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          Manage categories, products and extra charges like delivery.
        </p>
      </div>

      <div className="mt-6">
        <CatalogManager categories={categories} products={products} charges={charges} />
      </div>
    </div>
  );
});