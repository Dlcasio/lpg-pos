// src/app/(app)/sales/return/history/page.tsx
// ASSUMPTION: tank_loans has created_at, and a returned tank is stored as a negative quantity.
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { streamed } from "@/components/streamed";
import { SalesShell } from "@/components/sales/sales-shell";
import { peso2 } from "@/lib/format";

const HEADING = "[font-family:var(--font-display)]";
const DAY = 86_400_000;

type Loan = {
  customer_id: string | null;
  size_kg: number | null;
  quantity: number | null;
  created_at: string | null;
};

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
  });

const daysSince = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / DAY));

function ageTone(d: number) {
  if (d >= 30) return "bg-red-500/15 text-red-300";
  if (d >= 14) return "bg-amber-500/15 text-amber-300";
  return "bg-emerald-500/15 text-emerald-300";
}

export default streamed(async function ReturnHistoryPage() {
  await requireRole(["owner", "cashier"]);
  const supabase = await createClient();

  const [loansRes, depRes] = await Promise.all([
    supabase
      .from("tank_loans")
      .select("customer_id, size_kg, quantity, created_at")
      .order("created_at", { ascending: true })
      .limit(10000)
      .returns<Loan[]>(),
    supabase
      .from("cylinder_deposits")
      .select("id, customer_id, product_name, amount, refund_amount, returned_at")
      .eq("status", "returned")
      .order("returned_at", { ascending: false })
      .limit(200),
  ]);

  const loans = loansRes.data ?? [];

  // Oldest borrowed tanks are treated as returned first (FIFO), so what is left
  // tells us how long each customer has really owed a tank.
  const batches = new Map<string, { qty: number; at: string }[]>();
  const returnedTanks: { customerId: string; size: number; qty: number; at: string }[] = [];
  for (const l of loans) {
    if (!l.customer_id || l.size_kg == null || !l.created_at) continue;
    const key = `${l.customer_id}|${l.size_kg}`;
    const q = Number(l.quantity || 0);
    const arr = batches.get(key) ?? [];
    if (q > 0) {
      arr.push({ qty: q, at: l.created_at });
    } else if (q < 0) {
      returnedTanks.push({ customerId: l.customer_id, size: Number(l.size_kg), qty: -q, at: l.created_at });
      let need = -q;
      while (need > 0 && arr.length) {
        const take = Math.min(arr[0].qty, need);
        arr[0].qty -= take;
        need -= take;
        if (arr[0].qty === 0) arr.shift();
      }
    }
    batches.set(key, arr);
  }

  const owing = [...batches.entries()]
    .filter(([, arr]) => arr.length > 0)
    .map(([key, arr]) => {
      const [customerId, size] = key.split("|");
      return {
        customerId,
        size: Number(size),
        qty: arr.reduce((s, b) => s + b.qty, 0),
        days: daysSince(arr[0].at),
      };
    })
    .sort((a, b) => b.days - a.days);

  const history = [
    ...returnedTanks.map((r) => ({
      key: `t-${r.customerId}-${r.size}-${r.at}`,
      customerId: r.customerId,
      at: r.at,
      what: `${r.qty} × ${r.size} kg returned`,
      money: null as number | null,
    })),
    ...(depRes.data ?? []).map((d) => ({
      key: `d-${d.id}`,
      customerId: String(d.customer_id),
      at: String(d.returned_at),
      what: `${String(d.product_name)} deposit refunded`,
      money: Number(d.refund_amount ?? d.amount),
    })),
  ]
    .filter((h) => h.at && h.at !== "null")
    .sort((a, b) => +new Date(b.at) - +new Date(a.at))
    .slice(0, 100);

  const ids = [...new Set([...owing.map((o) => o.customerId), ...history.map((h) => h.customerId)])];
  const names = new Map<string, string>();
  if (ids.length) {
    const { data } = await supabase.from("customers").select("id, name").in("id", ids);
    for (const c of data ?? []) names.set(String(c.id), String(c.name));
  }
  const nameOf = (id: string) => names.get(id) ?? "Unknown customer";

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
              Return history
            </h1>
            <p className="text-sm text-neutral-400">Past returns, and how long each customer has owed a tank.</p>
          </div>
        </header>

        {loansRes.error && (
          <p role="alert" className="mt-6 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            Couldn&apos;t load borrowed cylinders. Please refresh the page.
          </p>
        )}

        <section className="mt-6">
          <h2 className={`${HEADING} mb-3 text-lg font-semibold text-white`}>Still owing a tank</h2>
          {owing.length === 0 ? (
            <p className="rounded-2xl border border-neutral-800 bg-neutral-900/60 py-10 text-center text-sm text-neutral-400">
              Nobody owes a cylinder right now.
            </p>
          ) : (
            <ul className="divide-y divide-neutral-800 rounded-2xl border border-neutral-800 bg-neutral-900/60">
              {owing.map((o) => (
                <li key={`${o.customerId}-${o.size}`} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{nameOf(o.customerId)}</p>
                    <p className="text-xs text-neutral-500">
                      Owes {o.qty} × {o.size} kg
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${ageTone(o.days)}`}>
                    {o.days === 0 ? "Today" : `${o.days} ${o.days === 1 ? "day" : "days"}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-8">
          <h2 className={`${HEADING} mb-3 text-lg font-semibold text-white`}>Past returns</h2>
          {history.length === 0 ? (
            <p className="rounded-2xl border border-neutral-800 bg-neutral-900/60 py-10 text-center text-sm text-neutral-400">
              No returns yet. Returned tanks and refunded deposits will show up here.
            </p>
          ) : (
            <ul className="divide-y divide-neutral-800 rounded-2xl border border-neutral-800 bg-neutral-900/60">
              {history.map((h) => (
                <li key={h.key} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{nameOf(h.customerId)}</p>
                    <p className="truncate text-xs text-neutral-500">
                      {h.what} · {when(h.at)}
                    </p>
                  </div>
                  {h.money != null && (
                    <p className="shrink-0 text-sm font-semibold tabular-nums text-white">{peso2.format(h.money)}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </SalesShell>
  );
});