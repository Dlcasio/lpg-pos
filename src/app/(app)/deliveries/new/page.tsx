import { Suspense } from "react";
import Link from "next/link";
import { z } from "zod";
import { ArrowLeft } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { body, display } from "@/lib/fonts";
import { NewDeliveryForm } from "../new-delivery-form";

export const instant = false;
type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

// If the page still scrolls a little on your screen, make the 4rem below bigger
// (for example 5rem). If there is empty space at the bottom, make it smaller.
export default function NewDeliveryPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className={`${body.variable} ${display.variable} ${body.className} w-full lg:h-[calc(100svh-4rem)]`}>
      <div className="flex h-full min-h-[calc(100svh-4rem)] w-full flex-col rounded-3xl border border-neutral-800 bg-neutral-950 p-4 text-neutral-100 sm:p-6 lg:min-h-0">
        <header className="flex shrink-0 items-center gap-4">
          <Link
            href="/deliveries"
            aria-label="Back to deliveries"
            className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900 text-neutral-300 transition hover:border-neutral-700 hover:text-white"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </Link>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white [font-family:var(--font-display)] sm:text-3xl">
              New delivery
            </h1>
            <p className="text-sm text-neutral-400 sm:text-base">
              Take the order while the customer is on the phone.
            </p>
          </div>
        </header>

        <Suspense
          fallback={
            <div
              className="mt-4 grid flex-1 animate-pulse gap-4 lg:grid-cols-12"
              aria-busy="true"
            >
              <div className="min-h-64 rounded-2xl bg-neutral-900 lg:col-span-4" />
              <div className="min-h-64 rounded-2xl bg-neutral-900 lg:col-span-4" />
              <div className="min-h-64 rounded-2xl bg-neutral-900 lg:col-span-4" />
            </div>
          }
        >
          <DeliveryFormLoader searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function DeliveryFormLoader({ searchParams }: { searchParams: SearchParams }) {
  await requireRole(["owner", "cashier"]);
  const sp = await searchParams;

  const preselect =
    typeof sp.customer === "string" && z.uuid().safeParse(sp.customer).success
      ? sp.customer
      : null;

  const supabase = await createClient();
  const [custRes, prodRes, chargeRes, riderRes] = await Promise.all([
    supabase
      .from("customers")
      .select("id, name, phone, address")
      .eq("is_active", true)
      .eq("is_walk_in", false)
      .order("name")
      .limit(1000),
    supabase
      .from("products")
      .select("id, name, size_kg, price, deposit, stock_full, kind")
      .eq("is_active", true)
      .order("name"),
    supabase.from("charges").select("*").eq("is_active", true).order("name"),
    supabase.from("riders").select("id, name").eq("is_active", true).order("name"),
  ]);

  const customers = (custRes.data ?? []).map((c) => ({
    id: String(c.id),
    name: String(c.name),
    phone: (c.phone as string | null) ?? null,
    address: (c.address as string | null) ?? null,
  }));

  const products = (prodRes.data ?? []).map((p) => ({
    id: String(p.id),
    name: String(p.name),
    price: Number(p.price) || 0,
    deposit: Number(p.deposit) || 0,
    stock: Number(p.stock_full) || 0,
    kind: String(p.kind),
  }));

  // The fee table's default-amount column name isn't fixed, so look for it.
  const charges = (chargeRes.data ?? []).map((c: Record<string, unknown>) => ({
    id: String(c.id),
    name: String(c.name),
    amount: Number(c.amount ?? c.default_amount ?? c.price ?? c.fee ?? 0) || 0,
  }));

  const riders = (riderRes.data ?? []).map((r) => ({
    id: String(r.id),
    name: String(r.name),
  }));

  return (
    <NewDeliveryForm
      customers={customers}
      products={products}
      charges={charges}
      riders={riders}
      initialCustomerId={preselect}
    />
  );
}