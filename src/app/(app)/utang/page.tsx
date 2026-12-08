import { Suspense } from "react";
import { requireRole } from "@/lib/auth/session";
import { getBalances } from "@/lib/utang";
import { peso2 } from "@/lib/format";
import { PaymentForm } from "./payment-form";

const panel = "rounded-2xl border border-white/[0.07] bg-white/[0.02]";

export default function UtangPage() {
  return (
    <Suspense fallback={<UtangSkeleton />}>
      <UtangContent />
    </Suspense>
  );
}

function UtangSkeleton() {
  return (
    <div className="mx-auto max-w-4xl rounded-3xl bg-[#0d0f14] p-6 ring-1 ring-white/[0.06]">
      <div className="h-8 w-32 animate-pulse rounded-lg bg-white/[0.06]" />
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="h-24 animate-pulse rounded-2xl bg-white/[0.04]" />
        <div className="h-24 animate-pulse rounded-2xl bg-white/[0.04]" />
      </div>
      <div className="mt-4 h-72 animate-pulse rounded-2xl bg-white/[0.04]" />
    </div>
  );
}

async function UtangContent() {
  await requireRole(["owner", "cashier"]);

  let data: Awaited<ReturnType<typeof getBalances>>;
  try {
    data = await getBalances();
  } catch {
    return (
      <div className="mx-auto max-w-4xl rounded-3xl bg-[#0d0f14] p-6 text-neutral-100 ring-1 ring-white/[0.06]">
        <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
          Couldn&apos;t load the utang list. Please refresh the page.
        </p>
      </div>
    );
  }

  const { rows, total } = data;

  return (
    <div className="mx-auto max-w-4xl rounded-3xl bg-[#0d0f14] p-6 font-sans text-neutral-100 ring-1 ring-white/[0.06]">
      <h1 className="font-display text-2xl font-semibold tracking-tight">Utang</h1>
      <p className="mt-0.5 text-sm text-neutral-400">Customers with an unpaid balance</p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className={`${panel} p-4`}>
          <p className="text-sm text-neutral-400">Total utang</p>
          <p className="mt-2 font-display text-2xl font-semibold tabular-nums tracking-tight">
            {peso2.format(total)}
          </p>
          <p className="mt-1 text-xs text-neutral-500">still to collect</p>
        </div>
        <div className={`${panel} p-4`}>
          <p className="text-sm text-neutral-400">Customers owing</p>
          <p className="mt-2 font-display text-2xl font-semibold tabular-nums tracking-tight">{rows.length}</p>
          <p className="mt-1 text-xs text-neutral-500">with a balance</p>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-white/[0.07] px-4 py-10 text-center text-sm text-neutral-500">
          Nobody owes anything right now.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((r) => (
            <li key={r.customerId} className={`${panel} p-4`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-neutral-100">{r.name}</p>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    {r.phone ? `${r.phone} · ` : ""}
                    {r.opening > 0 ? `Opening ${peso2.format(r.opening)} · ` : ""}
                    Credit {peso2.format(r.credit)} · Paid {peso2.format(r.paid)}
                  </p>
                </div>
                <p className="shrink-0 font-display text-xl font-semibold tabular-nums text-orange-400">
                  {peso2.format(r.balance)}
                </p>
              </div>
              <PaymentForm customerId={r.customerId} balance={r.balance} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
