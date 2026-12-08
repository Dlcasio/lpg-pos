import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { streamed } from "@/components/streamed";
import { SalesShell } from "@/components/sales/sales-shell";
import { AccountsManager, type Account } from "./accounts-manager";

// Calendar days in Philippine time.
const dayNo = (d: Date) =>
  Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(d)) / 86_400_000;
const daysSince = (at: string | null) => (at ? dayNo(new Date()) - dayNo(new Date(at)) : null);

type Row = Omit<Account, "utangDays" | "tankDays"> & {
  utang_since: string | null;
  tank_since: string | null;
};

export default streamed(async function AccountsPage() {
  const ctx = await requireRole(["owner", "cashier"]);
  const supabase = await createClient();
  const [acc, prod, chq] = await Promise.all([
    supabase.rpc("customer_accounts"),
    supabase.from("products").select("id, name, size_kg").eq("kind", "cylinder").not("size_kg", "is", null).order("name"),
    supabase
      .from("payments")
      .select("id, amount, cheque_no, bank, cheque_date, customers(name)")
      .eq("cheque_status", "pending")
      .order("cheque_date"),
  ]);

  return (
    <SalesShell>
      <div className="mx-auto w-full max-w-4xl pb-4">
        <Link href="/sales" className="text-sm text-neutral-400 hover:text-white">← Sales</Link>
        <h1 className="mt-3 text-2xl font-semibold text-white">Utang &amp; borrowed tanks</h1>
        {acc.error || prod.error || chq.error ? (
          <p role="alert" className="mt-4 text-sm text-red-300">Couldn&apos;t load accounts. Please refresh.</p>
        ) : (
          <AccountsManager
            isOwner={ctx.profile.role === "owner"}
            accounts={((acc.data ?? []) as Row[]).map((a) => ({
              ...a,
              utangDays: daysSince(a.utang_since),
              tankDays: daysSince(a.tank_since),
              balance: Number(a.balance),
              tanks: a.tanks.map((t) => ({ size_kg: Number(t.size_kg), quantity: Number(t.quantity) })),
            }))}
            cylinders={(prod.data ?? []).map((p) => ({ id: p.id, name: p.name, size_kg: Number(p.size_kg) }))}
            cheques={(chq.data ?? []).map((c) => ({
              id: c.id,
              name: (c.customers as unknown as { name: string } | null)?.name ?? "—",
              amount: Number(c.amount),
              cheque_no: c.cheque_no,
              bank: c.bank,
              cheque_date: c.cheque_date,
            }))}
          />
        )}
      </div>
    </SalesShell>
  );
});
