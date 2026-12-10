// src/app/(app)/sales/return/page.tsx  (your existing page, plus a History link in the header)
import Link from "next/link";
import { ArrowLeft, History } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { streamed } from "@/components/streamed";
import { SalesShell } from "@/components/sales/sales-shell";
import { ReturnForm, type CylinderOption, type OwingCustomer } from "./return-form";

const HEADING = "[font-family:var(--font-display)]";

export default streamed(async function ReturnCylinderPage() {
  await requireRole(["owner", "cashier"]);
  const supabase = await createClient();

  const [loansRes, prodRes] = await Promise.all([
    supabase.from("tank_loans").select("customer_id, size_kg, quantity").limit(10000),
    supabase
      .from("products")
      .select("id, name, size_kg")
      .eq("kind", "cylinder")
      .eq("is_active", true)
      .order("size_kg")
      .order("name"),
  ]);

  // What each customer still owes: borrowed minus returned, per size.
  const owed = new Map<string, Map<number, number>>();
  for (const l of loansRes.data ?? []) {
    if (!l.customer_id || l.size_kg == null) continue;
    const id = String(l.customer_id);
    const size = Number(l.size_kg);
    const m = owed.get(id) ?? new Map<number, number>();
    m.set(size, (m.get(size) ?? 0) + Number(l.quantity || 0));
    owed.set(id, m);
  }

  const ids = [...owed.entries()].filter(([, m]) => [...m.values()].some((q) => q > 0)).map(([id]) => id);
  let customers: OwingCustomer[] = [];
  if (ids.length) {
    const { data } = await supabase.from("customers").select("id, name, phone").in("id", ids);
    customers = (data ?? [])
      .map((c) => ({
        id: String(c.id),
        name: String(c.name),
        phone: (c.phone as string | null) ?? null,
        owed: [...(owed.get(String(c.id)) ?? [])]
          .filter(([, q]) => q > 0)
          .map(([size, qty]) => ({ size, qty }))
          .sort((a, b) => a.size - b.size),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  const options: CylinderOption[] = (prodRes.data ?? [])
    .filter((p) => p.size_kg != null)
    .map((p) => ({ id: String(p.id), name: String(p.name), size: Number(p.size_kg) }));

  return (
    <SalesShell>
      <div className="mx-auto w-full max-w-2xl pb-4">
        <header className="gp-fade-up flex items-center gap-4">
          <Link
            href="/sales"
            aria-label="Back to sales"
            className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900 text-neutral-300 transition hover:border-neutral-700 hover:text-white"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </Link>
          <div className="min-w-0">
            <h1 className={`${HEADING} text-2xl font-semibold tracking-tight text-white sm:text-3xl`}>
              Return cylinder (R.C)
            </h1>
            <p className="text-sm text-neutral-400">
              A customer brings back an empty they borrowed earlier.
            </p>
          </div>
          <Link
            href="/sales/return/history"
            className="ml-auto inline-flex h-11 shrink-0 items-center gap-2 rounded-xl border border-neutral-800 bg-neutral-900 px-4 text-sm font-medium text-neutral-200 transition hover:border-neutral-700 hover:text-white"
          >
            <History className="size-4" aria-hidden="true" />
            History
          </Link>
        </header>

        <div className="mt-6">
          {loansRes.error ? (
            <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              Couldn&apos;t load borrowed cylinders. Please refresh the page.
            </p>
          ) : customers.length === 0 ? (
            <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60 py-14 text-center">
              <p className="text-sm font-medium text-white">No borrowed cylinders</p>
              <p className="mt-1 text-sm text-neutral-400">
                Nobody owes a cylinder right now. Borrowed tanks are added when you make a refill sale.
              </p>
            </div>
          ) : (
            <ReturnForm customers={customers} options={options} />
          )}
        </div>
      </div>
    </SalesShell>
  );
});