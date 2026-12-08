import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ArrowLeft, ChevronRight, Package, Pencil, Receipt, Wallet } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { streamed } from "@/components/streamed";
import { formatShort, peso2, saleNo } from "@/lib/format";
import { ActiveToggle } from "../active-toggle";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

const panel = "rounded-2xl border border-white/[0.07] bg-white/[0.02]";

export default streamed(async function CustomerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(["owner", "cashier"]);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();

  const [customerRes, heldRes, salesRes] = await Promise.all([
    supabase
      .from("customers")
      .select("id, name, phone, address, notes, is_walk_in, is_active")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("cylinder_deposits")
      .select("product_name, amount")
      .eq("customer_id", id)
      .eq("status", "held"),
    supabase
      .from("sales")
      .select("id, sale_no, total, created_at", { count: "exact" })
      .eq("customer_id", id)
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  const customer = customerRes.data;
  if (!customer) notFound();

  // Group held cylinders by product
  const groups = new Map<string, { count: number; amount: number }>();
  for (const h of heldRes.data ?? []) {
    const cur = groups.get(h.product_name) ?? { count: 0, amount: 0 };
    cur.count += 1;
    cur.amount += Number(h.amount);
    groups.set(h.product_name, cur);
  }
  const heldCount = (heldRes.data ?? []).length;
  const heldAmount = [...groups.values()].reduce((s, g) => s + g.amount, 0);
  const sales = salesRes.data ?? [];
  const salesCount = salesRes.count ?? 0;

  const tiles = [
    { label: "Cylinders held", value: String(heldCount), icon: Package, tone: "bg-emerald-500/10 text-emerald-400" },
    { label: "Deposits held", value: peso2.format(heldAmount), icon: Wallet, tone: "bg-violet-500/10 text-violet-400" },
    { label: "Total sales", value: String(salesCount), icon: Receipt, tone: "bg-sky-500/10 text-sky-400" },
  ];

  const contact = [
    { label: "Phone", value: customer.phone },
    { label: "Address", value: customer.address },
    { label: "Notes", value: customer.notes },
  ];

  return (
    <div className="mx-auto flex h-[calc(100dvh-3rem)] min-h-[560px] max-w-5xl flex-col rounded-3xl bg-[#0d0f14] p-6 font-sans text-neutral-100 ring-1 ring-white/[0.06]">
      <Link
        href="/customers"
        className="inline-flex w-fit items-center gap-1 text-sm text-neutral-400 transition hover:text-neutral-100"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Customers
      </Link>

      {/* Header */}
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-500/30 to-orange-500/5 text-sm font-semibold text-orange-300 ring-1 ring-orange-500/25">
            {initials(customer.name)}
          </div>
          <div>
            <h1 className="flex flex-wrap items-center gap-2 font-display text-2xl font-semibold tracking-tight">
              {customer.name}
              {customer.is_walk_in ? (
                <span className="rounded-full bg-white/10 px-2 py-0.5 font-sans text-xs font-medium text-neutral-300">
                  Walk-in
                </span>
              ) : null}
              {!customer.is_active ? (
                <span className="rounded-full bg-red-500/10 px-2 py-0.5 font-sans text-xs font-medium text-red-300">
                  Turned off
                </span>
              ) : null}
            </h1>
            {customer.is_walk_in ? (
              <p className="text-sm text-neutral-400">
                Used for sales where the customer isn&apos;t recorded.
              </p>
            ) : null}
          </div>
        </div>

        {!customer.is_walk_in ? (
          <div className="flex items-start gap-2">
            <Link
              href={`/customers/${customer.id}/edit`}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 text-sm font-medium text-neutral-200 transition hover:bg-white/[0.08]"
            >
              <Pencil className="size-4" aria-hidden="true" />
              Edit
            </Link>
            <ActiveToggle id={customer.id} active={customer.is_active} />
          </div>
        ) : null}
      </div>

      {/* Body: contact on the left, activity on the right */}
      <div
        className={`mt-5 grid min-h-0 flex-1 gap-4 ${
          customer.is_walk_in ? "" : "lg:grid-cols-[280px_1fr]"
        }`}
      >
        {!customer.is_walk_in ? (
          <aside className={`${panel} min-h-0 space-y-5 overflow-y-auto p-5`}>
            {contact.map((c) => (
              <div key={c.label}>
                <p className="text-xs font-medium text-neutral-500">{c.label}</p>
                <p className="mt-1 whitespace-pre-line break-words text-sm text-neutral-100">
                  {c.value ?? "—"}
                </p>
              </div>
            ))}
          </aside>
        ) : null}

        <div className="flex min-h-0 flex-col gap-4">
          {/* Summary */}
          <div className="grid shrink-0 gap-3 sm:grid-cols-3">
            {tiles.map(({ label, value, icon: Icon, tone }) => (
              <div key={label} className={`${panel} p-4`}>
                <div className="flex items-center justify-between">
                  <p className="text-sm text-neutral-400">{label}</p>
                  <div className={`flex size-8 items-center justify-center rounded-lg ${tone}`}>
                    <Icon className="size-4" aria-hidden="true" />
                  </div>
                </div>
                <p className="mt-2 font-display text-2xl font-semibold tabular-nums tracking-tight">
                  {value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid min-h-0 flex-1 gap-4 md:grid-cols-2">
            {/* Cylinders held */}
            <section className={`${panel} flex min-h-0 flex-col p-5`}>
              <h2 className="font-display text-base font-semibold">Cylinders held</h2>
              <p className="mt-0.5 text-xs text-neutral-500">
                The deposit is refunded when they come back.
              </p>
              {groups.size === 0 ? (
                <p className="mt-4 text-sm text-neutral-500">No cylinders held.</p>
              ) : (
                <ul className="mt-3 min-h-0 flex-1 divide-y divide-white/[0.06] overflow-y-auto">
                  {[...groups.entries()].map(([name, g]) => (
                    <li key={name} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <span className="text-neutral-200">
                        {g.count} × {name}
                      </span>
                      <span className="shrink-0 font-medium tabular-nums text-neutral-100">
                        {peso2.format(g.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Recent sales */}
            <section className={`${panel} flex min-h-0 flex-col p-5`}>
              <h2 className="font-display text-base font-semibold">Recent sales</h2>
              {salesCount > sales.length ? (
                <p className="mt-0.5 text-xs text-neutral-500">
                  Latest {sales.length} of {salesCount}
                </p>
              ) : null}
              {sales.length === 0 ? (
                <p className="mt-4 text-sm text-neutral-500">No sales yet.</p>
              ) : (
                <ul className="mt-2 min-h-0 flex-1 divide-y divide-white/[0.06] overflow-y-auto">
                  {sales.map((s) => (
                    <li key={s.id}>
                      <Link
                        href={`/sales/${s.id}`}
                        className="group flex items-center justify-between gap-2 rounded-lg px-1 py-2.5 text-sm transition-colors hover:bg-white/[0.04]"
                      >
                        <span className="min-w-0">
                          <span className="font-medium tabular-nums text-neutral-100">
                            {saleNo(s.sale_no)}
                          </span>
                          <span className="ml-2 text-xs text-neutral-500">
                            {formatShort(s.created_at)}
                          </span>
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="font-semibold tabular-nums text-neutral-100">
                            {peso2.format(Number(s.total))}
                          </span>
                          <ChevronRight
                            className="size-4 text-neutral-600 group-hover:text-neutral-300"
                            aria-hidden="true"
                          />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
});