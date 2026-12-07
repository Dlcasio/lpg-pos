import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Users,
  X,
} from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { peso2 } from "@/lib/format";
import { shellClass } from "./ui";

const PAGE_SIZE = 10;

// One grid definition shared by the header and every row.
const cols =
  "grid grid-cols-[minmax(0,1fr)_auto_1.25rem] items-center gap-4 " +
  "md:grid-cols-[minmax(0,2.2fr)_minmax(0,1.2fr)_minmax(0,1.8fr)_minmax(0,1.1fr)_1.25rem]";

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

export async function CustomersView({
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

  const href = (p: number, opts?: { clearSearch?: boolean }) => {
    const params = new URLSearchParams();
    if (showInactive) params.set("show", "inactive");
    if (q && !opts?.clearSearch) params.set("q", q);
    if (p > 1) params.set("page", String(p));
    const s = params.toString();
    return s ? `/customers?${s}` : "/customers";
  };

  const from = total === 0 ? 0 : offset + 1;
  const to = Math.min(offset + rows.length, total);

  return (
    <section className={shellClass}>
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">Customers</h1>
          <p className="mt-1 text-sm text-neutral-400">
            Manage your customers and track the cylinders they hold.
          </p>
        </div>
        <Link
          href="/customers/new"
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-orange-500 px-5 text-sm font-semibold text-neutral-950 shadow-lg shadow-orange-500/10 transition hover:bg-orange-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
        >
          <Plus className="size-4" aria-hidden="true" />
          Add customer
        </Link>
      </header>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <nav
          aria-label="Status"
          className="inline-flex w-fit gap-1 rounded-xl border border-white/[0.07] bg-white/[0.03] p-1"
        >
          {[
            { label: "Active", inactive: false },
            { label: "Turned off", inactive: true },
          ].map((tab) => {
            const current = showInactive === tab.inactive;
            return (
              <Link
                key={tab.label}
                href={tab.inactive ? "/customers?show=inactive" : "/customers"}
                aria-current={current ? "page" : undefined}
                className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
                  current
                    ? "bg-orange-500 text-neutral-950 shadow-sm"
                    : "text-neutral-400 hover:text-neutral-100"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>

        <form action="/customers" className="relative w-full sm:w-96">
          {showInactive ? <input type="hidden" name="show" value="inactive" /> : null}
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-neutral-500"
            aria-hidden="true"
          />
          <input
            name="q"
            defaultValue={q}
            placeholder="Search by name or phone"
            aria-label="Search customers"
            className="h-11 w-full rounded-xl border border-white/10 bg-white/[0.03] pl-10 pr-10 text-sm text-neutral-100 outline-none transition placeholder:text-neutral-500 focus:border-orange-500/70 focus:bg-white/[0.05] focus:ring-4 focus:ring-orange-500/15"
          />
          {q ? (
            <Link
              href={href(1, { clearSearch: true })}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-white/10 hover:text-neutral-200"
            >
              <X className="size-4" aria-hidden="true" />
            </Link>
          ) : null}
        </form>
      </div>

      {/* Table */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-white/[0.07] bg-white/[0.015]">
        {error ? (
          <p role="alert" className="m-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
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
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-orange-500/10 text-orange-400 ring-1 ring-orange-500/20">
              <Users className="size-6" aria-hidden="true" />
            </div>
            <p className="mt-4 text-base font-semibold text-neutral-100">
              {q
                ? "No customers match your search"
                : showInactive
                  ? "No customers are turned off"
                  : "No customers yet"}
            </p>
            <p className="mt-1 text-sm text-neutral-500">
              {q
                ? "Try a different name or phone number."
                : showInactive
                  ? "Customers you turn off will show up here."
                  : "Add your first customer to start tracking cylinders."}
            </p>
            {!q && !showInactive ? (
              <Link
                href="/customers/new"
                className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-neutral-950 transition hover:bg-orange-400"
              >
                <Plus className="size-4" aria-hidden="true" />
                Add customer
              </Link>
            ) : null}
          </div>
        ) : (
          <>
            <div
              className={`${cols} border-b border-white/[0.07] bg-white/[0.03] px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500`}
            >
              <span>Customer</span>
              <span className="hidden md:block">Phone</span>
              <span className="hidden md:block">Address</span>
              <span className="text-right md:text-left">Cylinders held</span>
              <span />
            </div>

            <ul className="min-h-0 flex-1 divide-y divide-white/[0.05] overflow-y-auto">
              {rows.map((c) => {
                const h = held.get(c.id);
                return (
                  <li key={c.id}>
                    <Link
                      href={`/customers/${c.id}`}
                      className={`${cols} group px-5 py-3 transition-colors hover:bg-white/[0.04] focus-visible:bg-white/[0.04] focus-visible:outline-none`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-500/30 to-orange-500/5 text-xs font-bold text-orange-300 ring-1 ring-orange-500/25">
                          {initials(c.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 text-sm font-semibold text-neutral-100">
                            <span className="truncate">{c.name}</span>
                            {c.is_walk_in ? (
                              <span className="shrink-0 rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-neutral-300">
                                Walk-in
                              </span>
                            ) : null}
                          </p>
                          <p className="truncate text-xs text-neutral-500 md:hidden">
                            {[c.phone, c.address].filter(Boolean).join(" · ") ||
                              "No contact details"}
                          </p>
                        </div>
                      </div>

                      <span className="hidden truncate text-sm tabular-nums text-neutral-300 md:block">
                        {c.phone || <span className="text-neutral-600">—</span>}
                      </span>
                      <span className="hidden truncate text-sm text-neutral-400 md:block">
                        {c.address || <span className="text-neutral-600">—</span>}
                      </span>

                      <div className="text-right md:text-left">
                        {h ? (
                          <>
                            <span className="inline-flex items-center rounded-full bg-orange-500/10 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-orange-300 ring-1 ring-orange-500/20">
                              {h.count} {h.count === 1 ? "cylinder" : "cylinders"}
                            </span>
                            <p className="mt-1 text-xs tabular-nums text-neutral-500">
                              {peso2.format(h.amount)} deposit
                            </p>
                          </>
                        ) : (
                          <span className="text-sm text-neutral-600">—</span>
                        )}
                      </div>

                      <ChevronRight
                        className="size-4 text-neutral-600 transition group-hover:translate-x-0.5 group-hover:text-neutral-300"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>

            <nav
              aria-label="Pages"
              className="flex items-center justify-between gap-3 border-t border-white/[0.07] bg-white/[0.02] px-5 py-3"
            >
              <p className="text-xs tabular-nums text-neutral-500">
                Showing <span className="font-semibold text-neutral-300">{from}–{to}</span> of{" "}
                <span className="font-semibold text-neutral-300">{total}</span>
              </p>
              {lastPage > 1 ? (
                <div className="flex items-center gap-2">
                  {page > 1 ? (
                    <Link
                      href={href(page - 1)}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/10 px-3 text-sm font-medium text-neutral-300 transition hover:bg-white/[0.06]"
                    >
                      <ChevronLeft className="size-4" aria-hidden="true" />
                      Previous
                    </Link>
                  ) : null}
                  <span className="px-1 text-xs tabular-nums text-neutral-500">
                    {page} / {lastPage}
                  </span>
                  {page < lastPage ? (
                    <Link
                      href={href(page + 1)}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/10 px-3 text-sm font-medium text-neutral-300 transition hover:bg-white/[0.06]"
                    >
                      Next
                      <ChevronRight className="size-4" aria-hidden="true" />
                    </Link>
                  ) : null}
                </div>
              ) : null}
            </nav>
          </>
        )}
      </div>
    </section>
  );
}