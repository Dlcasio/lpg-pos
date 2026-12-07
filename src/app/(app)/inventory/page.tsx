import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { AlertTriangle, Boxes, History, PackageCheck, PackageX } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { streamed } from "@/components/streamed";
import { CountUp } from "@/components/dashboard/count-up";
import { d } from "@/components/dashboard/widgets";
import { formatShort } from "@/lib/format";
import type { Product } from "@/lib/sales";
import { LOW_STOCK } from "@/lib/inventory";
import { InventoryTable } from "@/app/(app)/inventory/inventory-table";

type Movement = {
  id: string;
  created_at: string;
  product_name: string;
  kind: "restock" | "receive" | "correction";
  full_delta: number;
  empty_delta: number;
  reason: string | null;
  user_name: string | null;
};

const KIND_LABEL: Record<Movement["kind"], string> = {
  restock: "Restock",
  receive: "Added full",
  correction: "Correction",
};

const TONES = {
  emerald: "bg-emerald-500/10 text-emerald-300 ring-emerald-500/20",
  sky: "bg-sky-500/10 text-sky-300 ring-sky-500/20",
  amber: "bg-amber-500/10 text-amber-300 ring-amber-500/20",
  red: "bg-red-500/10 text-red-300 ring-red-500/20",
} as const;

function StatTile({
  label,
  icon: Icon,
  tone,
  hint,
  delay,
  children,
}: {
  label: string;
  icon: LucideIcon;
  tone: keyof typeof TONES;
  hint: string;
  delay: number;
  children: ReactNode;
}) {
  return (
    <div
      className="gp-fade-up rounded-2xl border border-white/10 bg-neutral-900 p-5 transition duration-300 hover:border-white/20"
      style={d(delay)}
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-neutral-400">{label}</p>
        <div
          className={`flex size-9 items-center justify-center rounded-xl ring-1 ring-inset ${TONES[tone]}`}
        >
          <Icon className="size-4" aria-hidden="true" />
        </div>
      </div>
      <p className="mt-4 text-4xl font-semibold tracking-tight text-white tabular-nums">
        {children}
      </p>
      <p className="mt-1 text-xs text-neutral-500">{hint}</p>
    </div>
  );
}

const sign = (n: number) => (n > 0 ? `+${n}` : String(n));

export default streamed(async function InventoryPage() {
  const ctx = await requireRole(["owner", "cashier"]);
  const canEdit = ctx.profile.role === "owner";

  const supabase = await createClient();
  const [prodRes, moveRes] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, kind, size_kg, price, deposit, stock_full, stock_empty, category_id")
      .eq("is_active", true)
      .order("kind", { ascending: false })
      .order("size_kg", { ascending: true, nullsFirst: false })
      .order("name"),
    supabase
      .from("stock_movements")
      .select("id, created_at, product_name, kind, full_delta, empty_delta, reason, user_name")
      .order("created_at", { ascending: false })
      .limit(15),
  ]);

  const products = ((prodRes.data ?? []) as Product[]).map((p) => ({
    ...p,
    price: Number(p.price),
    deposit: Number(p.deposit),
    size_kg: p.size_kg === null ? null : Number(p.size_kg),
  }));
  const moves = (moveRes.data ?? []) as Movement[];

  const cylinders = products.filter((p) => p.kind === "cylinder");
  const totalFull = cylinders.reduce((s, p) => s + p.stock_full, 0);
  const totalEmpty = cylinders.reduce((s, p) => s + p.stock_empty, 0);
  const low = products.filter((p) => p.stock_full > 0 && p.stock_full <= LOW_STOCK).length;
  const out = products.filter((p) => p.stock_full === 0).length;

  return (
    <div className="mx-auto max-w-6xl">
      <div className="gp-fade-up">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-orange-400">
          Stock control
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          Inventory
        </h1>
        <p className="mt-2 max-w-xl text-sm text-neutral-400">
          Full and empty cylinders on hand. Sales update these numbers automatically.
        </p>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Full cylinders" icon={PackageCheck} tone="emerald" hint="Ready to sell" delay={60}>
          <CountUp value={totalFull} />
        </StatTile>
        <StatTile label="Empty cylinders" icon={Boxes} tone="sky" hint="Waiting for the supplier" delay={120}>
          <CountUp value={totalEmpty} />
        </StatTile>
        <StatTile
          label="Low stock"
          icon={AlertTriangle}
          tone="amber"
          hint={`${LOW_STOCK} or fewer full`}
          delay={180}
        >
          <CountUp value={low} />
        </StatTile>
        <StatTile label="Out of stock" icon={PackageX} tone="red" hint="No full stock left" delay={240}>
          <CountUp value={out} />
        </StatTile>
      </div>

      <section
        className="gp-fade-up mt-6 rounded-2xl border border-white/10 bg-neutral-900 p-5"
        style={d(300)}
      >
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-base font-semibold text-white">Stock on hand</h2>
          <p className="text-xs text-neutral-500">{products.length} products</p>
        </div>
        {prodRes.error ? (
          <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
            Couldn&apos;t load inventory. Please refresh the page.
          </p>
        ) : products.length === 0 ? (
          <p className="py-10 text-center text-sm text-neutral-500">
            No products yet. Add products in the catalog first.
          </p>
        ) : (
          <InventoryTable products={products} canEdit={canEdit} />
        )}
      </section>

      <section
        className="gp-fade-up mt-6 rounded-2xl border border-white/10 bg-neutral-900 p-5"
        style={d(360)}
      >
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-base font-semibold text-white">Recent stock changes</h2>
          <p className="text-xs text-neutral-500">Manual restocks and corrections</p>
        </div>
        {moves.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-center">
            <div className="flex size-11 items-center justify-center rounded-full bg-white/5 text-neutral-500">
              <History className="size-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm text-neutral-500">No manual stock changes yet.</p>
          </div>
        ) : (
          <ul className="divide-y divide-white/5">
            {moves.map((m) => (
              <li key={m.id} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-neutral-100">
                    {m.product_name}
                    <span className="ml-2 rounded-full bg-white/5 px-2 py-0.5 text-xs font-medium text-neutral-300">
                      {KIND_LABEL[m.kind]}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    {formatShort(m.created_at)}
                    {m.user_name ? ` · ${m.user_name}` : ""}
                    {m.reason ? ` · ${m.reason}` : ""}
                  </p>
                </div>
                <p className="shrink-0 text-right text-sm tabular-nums text-neutral-300">
                  Full {sign(m.full_delta)}
                  {m.empty_delta !== 0 && (
                    <span className="ml-3">Empty {sign(m.empty_delta)}</span>
                  )}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
});