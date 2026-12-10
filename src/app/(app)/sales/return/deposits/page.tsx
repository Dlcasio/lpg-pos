import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { streamed } from "@/components/streamed";
import { SalesShell } from "@/components/sales/sales-shell";
import { DepositList, type DepositRowData } from "./deposit-list";

const HEADING = "[font-family:var(--font-display)]";

export default streamed(async function DepositsPage() {
  await requireRole(["owner", "cashier"]);
  const supabase = await createClient();

  const { data: deposits, error } = await supabase
    .from("cylinder_deposits")
    .select("id, customer_id, product_name, amount, created_at")
    .eq("status", "held")
    .order("created_at", { ascending: true })
    .limit(1000);

  const ids = [...new Set((deposits ?? []).map((d) => String(d.customer_id)))];
  const names = new Map<string, { name: string; phone: string | null }>();
  if (ids.length) {
    const { data: custs } = await supabase
      .from("customers")
      .select("id, name, phone")
      .in("id", ids);
    for (const c of custs ?? []) {
      names.set(String(c.id), {
        name: String(c.name),
        phone: (c.phone as string | null) ?? null,
      });
    }
  }

  const now = Date.now();
  const rows: DepositRowData[] = (deposits ?? []).map((d) => {
    const c = names.get(String(d.customer_id));
    return {
      id: String(d.id),
      customerName: c?.name ?? "Unknown customer",
      phone: c?.phone ?? null,
      productName: String(d.product_name),
      amount: Number(d.amount),
      days: Math.max(0, Math.floor((now - new Date(String(d.created_at)).getTime()) / 86_400_000)),
    };
  });

  return (
    <SalesShell>
      <div className="mx-auto w-full max-w-3xl pb-4">
        <header className="gp-fade-up flex items-center gap-4">
          <Link
            href="/sales/return"
            aria-label="Back to return cylinder"
            className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900 text-neutral-300 transition hover:border-neutral-700 hover:text-white"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </Link>
          <div>
            <h1 className={`${HEADING} text-2xl font-semibold tracking-tight text-white sm:text-3xl`}>
              Deposits held
            </h1>
            <p className="text-sm text-neutral-400">
              Cylinders customers bought with a deposit. Refund when they bring one back.
            </p>
          </div>
        </header>

        <div className="mt-6">
          {error ? (
            <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              Couldn&apos;t load deposits. Please refresh the page.
            </p>
          ) : rows.length === 0 ? (
            <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60 py-14 text-center">
              <p className="text-sm font-medium text-white">No deposits held</p>
              <p className="mt-1 text-sm text-neutral-400">
                Deposits appear here after a new cylinder is sold with a deposit.
              </p>
            </div>
          ) : (
            <DepositList rows={rows} />
          )}
        </div>
      </div>
    </SalesShell>
  );
});