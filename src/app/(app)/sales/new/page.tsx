import Link from "next/link";
import { ArrowLeft, Package } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { streamed } from "@/components/streamed";
import { SalesShell } from "@/components/sales/sales-shell";
import { NewSaleForm, type SaleCustomer } from "@/app/(app)/sales/new/new-sale-form";
import type { Category, Charge, Product } from "@/lib/sales";

const HEADING = "[font-family:var(--font-display)]";

export default streamed(async function NewSalePage() {
  await requireRole(["owner", "cashier"]);

  const supabase = await createClient();
  const [prodRes, catRes, chargeRes, custRes] = await Promise.all([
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
    supabase
      .from("customers")
      .select("id, name, phone, address")
      .eq("is_active", true)
      .eq("is_walk_in", false)
      .order("name")
      .limit(1000),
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
  const customers: SaleCustomer[] = (custRes.data ?? []).map((c) => ({
    id: String(c.id),
    name: String(c.name),
    phone: (c.phone as string | null) ?? null,
    address: (c.address as string | null) ?? null,
  }));

  return (
    <SalesShell fit>
      <header className="gp-fade-up flex shrink-0 items-center gap-4">
        <Link
          href="/sales"
          aria-label="Back to sales"
          className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900 text-neutral-300 transition hover:border-neutral-700 hover:text-white"
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
        </Link>
        <div>
          <h1 className={`${HEADING} text-2xl font-semibold tracking-tight text-white sm:text-3xl`}>
            New sale
          </h1>
          <p className="text-sm text-neutral-400">
            Tap a product to add it, then take payment.
          </p>
        </div>
      </header>

      <div className="mt-4 flex min-h-0 flex-1 flex-col">
        {prodRes.error ? (
          <p
            role="alert"
            className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
          >
            Couldn&apos;t load products. Please refresh the page.
          </p>
        ) : products.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-neutral-800 bg-neutral-900/60 py-14 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-orange-500/10 text-orange-400">
              <Package className="size-5" aria-hidden="true" />
            </div>
            <p className="mt-4 text-sm font-medium text-white">No products yet</p>
            <p className="mt-1 max-w-sm text-sm text-neutral-400">
              Add products in the catalog first.
            </p>
            <Link
              href="/sales/catalog"
              className="mt-5 inline-flex h-10 items-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-400"
            >
              Open catalog
            </Link>
          </div>
        ) : (
          <NewSaleForm
            products={products}
            categories={categories}
            charges={charges}
            customers={customers}
          />
        )}
      </div>
    </SalesShell>
  );
});
