import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, Search, Users } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { peso2 } from "@/lib/format";
import { streamed } from "@/components/streamed";

// Smaller pages so the whole screen fits without scrolling.
const PAGE_SIZE = 8;

type Row = {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  is_walk_in: boolean;
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

export default streamed(async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requireRole(["owner", "cashier"]);
  const sp = await searchParams;

  const showInactive = sp.show === "inactive";
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 60);
  const rawPage = typeof sp.page === "string" ? parseInt(sp.page, 10) : 1;
  const page =
    Number.isFinite(rawPage) && rawPage >= 1 ? Math.min(rawPage, 10_000) : 1;
  const offset = (page - 1) * PAGE_SIZE;

  const supabase = await createClient();

  let query = supabase
    .from("customers")
    .select("id, name, phone, address, is_walk_in", { count: "exact" })
    .eq("is_active", !showInactive)
    .order("is_walk_in", { ascending: false })
    .order("name", { ascending: true })
    .range(offset, offset + PAGE_SIZE - 1);

  if (q) {
    // Remove characters that have a special meaning in filters,
    // and search "%" and "_" literally.
    const safe = q.replace(/[,()"\\]/g, " ").replace(/[%_]/g, "\\$&");
    query = query.or(`name.ilike.%${safe}%,phone.ilike.%${safe}%`);
  }

  const { data, count, error } = await query;
  const rows = (data ?? []) as Row[];
  const total = count ?? 0;
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Cylinders held by the customers on this page
  const held = new Map<string, { count: number; amount: number }>();
  if (rows.length > 0) {
    const { data: deposits } = await supabase
      .from("cylinder_deposits")
      .select("customer_id, amount")
      .eq("status", "held")
      .in("customer_id", rows.map((r) => r.id));
    for (const d of deposits ?? []) {
      const cur = held.get(d.customer_id) ?? { count: 0, amount: 0 };
      cur.count += 1;
      cur.amount += Number(d.amount);
      held.set(d.customer_id, cur);
    }
  }

  const href = (p: number) => {
    const params = new URLSearchParams();
    if (showInactive) params.set("show", "inactive");
    if (q) params.set("q", q);
    if (p > 1) params.set("page", String(p));
    const s = params.toString();
    return s ? `/customers?${s}` : "/customers";
  };

  return (
    <div className="mx-auto flex h-[calc(100dvh-3rem)] min-h-[560px] max-w-5xl flex-col rounded-3xl bg-[#0d0f14] p-6 font-sans text-neutral-100 ring-1 ring-white/[0.06]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Customers</h1>
          <p className="mt-0.5 text-sm text-neutral-400">
            {total} {showInactive ? "turned off" : "active"} · and the cylinders they hold
          </p>
        </div>
        <Link
          href="/customers/new"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-neutral-950 transition hover:bg-orange-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
        >
          <Plus className="size-4" aria-hidden="true" />
          Add customer
        </Link>
      </div>

      {/* Toolbar */}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <nav
          aria-label="Status"
          className="inline-flex w-fit gap-1 rounded-xl bg-white/[0.05] p-1"
        >
          {[
            { label: "Active", inactive: false },
            { label: "Turned off", inactive: true },
          ].map((tab) => (
            <Link
              key={tab.label}
              href={tab.inactive ? "/customers?show=inactive" : "/customers"}
              aria-current={showInactive === tab.inactive ? "page" : undefined}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                showInactive === tab.inactive
                  ? "bg-white/10 text-white shadow-sm"
                  : "text-neutral-400 hover:text-neutral-100"
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </nav>

        <form action="/customers" className="relative w-full sm:w-72">
          {showInactive ? <input type="hidden" name="show" value="inactive" /> : null}
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-500"
            aria-hidden="true"
          />
          <input
            name="q"
            defaultValue={q}
            placeholder="Search name or phone"
            aria-label="Search customers"
            className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] pl-9 pr-3 text-sm text-neutral-100 outline-none transition placeholder:text-neutral-500 focus:border-orange-500/70 focus:ring-4 focus:ring-orange-500/15"
          />
        </form>
      </div>

      {/* List */}
      <div className="mt-4 flex min-h-0 flex-1 flex-col rounded-2xl border border-white/[0.07] bg-white/[0.02]">
        {error ? (
          <p role="alert" className="m-3 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
            Couldn&apos;t load customers.{" "}
            {page > 1 ? (
              <Link href={href(1)} className="font-medium underline">
                Back to the first page
              </Link>
            ) : (
              "Please refresh the page."
            )}
          </p>
        ) : rows.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-orange-500/10 text-orange-400">
              <Users className="size-5" aria-hidden="true" />
            </div>
            <p className="mt-4 text-sm font-medium text-neutral-100">
              {q
                ? "No customers match your search"
                : showInactive
                  ? "No customers are turned off"
                  : "No customers yet"}
            </p>
            {!q && !showInactive ? (
              <Link
                href="/customers/new"
                className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-neutral-950 hover:bg-orange-400"
              >
                <Plus className="size-4" aria-hidden="true" />
                Add customer
              </Link>
            ) : null}
          </div>
        ) : (
          <ul className="min-h-0 flex-1 divide-y divide-white/[0.06] overflow-y-auto">
            {rows.map((c) => {
              const h = held.get(c.id);
              return (
                <li key={c.id}>
                  <Link
                    href={`/customers/${c.id}`}
                    className="group flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-white/[0.04] focus-visible:bg-white/[0.04] focus-visible:outline-none"
                  >
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-500/25 to-orange-500/5 text-xs font-semibold text-orange-300 ring-1 ring-orange-500/20">
                      {initials(c.name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-sm font-medium text-neutral-100">
                        <span className="truncate">{c.name}</span>
                        {c.is_walk_in ? (
                          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium text-neutral-300">
                            Walk-in
                          </span>
                        ) : null}
                      </p>
                      <p className="truncate text-xs text-neutral-500">
                        {[c.phone, c.address].filter(Boolean).join(" · ") || "No contact details"}
                      </p>
                    </div>
                    {h ? (
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-medium tabular-nums text-neutral-100">
                          {h.count} {h.count === 1 ? "cylinder" : "cylinders"}
                        </p>
                        <p className="text-xs tabular-nums text-neutral-500">
                          {peso2.format(h.amount)} deposit
                        </p>
                      </div>
                    ) : null}
                    <ChevronRight
                      className="size-4 shrink-0 text-neutral-600 transition group-hover:translate-x-0.5 group-hover:text-neutral-300"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        {lastPage > 1 ? (
          <nav
            aria-label="Pages"
            className="flex items-center justify-between border-t border-white/[0.07] px-3 py-2.5"
          >
            {page > 1 ? (
              <Link
                href={href(page - 1)}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/10 px-3 text-sm font-medium text-neutral-300 hover:bg-white/[0.06]"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
                Previous
              </Link>
            ) : (
              <span />
            )}
            <p className="text-xs tabular-nums text-neutral-500">
              Page {page} of {lastPage}
            </p>
            {page < lastPage ? (
              <Link
                href={href(page + 1)}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/10 px-3 text-sm font-medium text-neutral-300 hover:bg-white/[0.06]"
              >
                Next
                <ChevronRight className="size-4" aria-hidden="true" />
              </Link>
            ) : (
              <span />
            )}
          </nav>
        ) : null}
      </div>
    </div>
  );
});