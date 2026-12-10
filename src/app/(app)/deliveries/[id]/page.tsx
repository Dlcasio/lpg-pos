import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ArrowLeft } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  STATUS_LABEL,
  STATUS_STYLE,
  SALE_TYPE_SHORT,
  deliveryNo,
  mapsUrl,
  peso,
  type DeliveryStatus,
} from "@/lib/deliveries";
import { CancelForm, ConfirmForm, DeliveredForm, DispatchForm } from "./delivery-actions";

export const instant = false;

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function DeliveryDetailPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  return (
    <div className="mx-auto max-w-3xl pb-32">
      <Link
        href="/deliveries"
        className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-neutral-800"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Deliveries
      </Link>
      <Suspense fallback={<div className="mt-6 h-40 animate-pulse rounded-md bg-neutral-100" />}>
        <Detail params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const num = (v: unknown) => Number(v) || 0;

const dateTime = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Manila",
});

async function Detail({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  await requireRole(["owner", "cashier", "rider"]);
  const { id } = await params;
  const sp = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: me } = user
    ? await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
    : { data: null };
  const role = String(me?.role ?? "");
  const isStaff = role === "owner" || role === "cashier";

  const [orderRes, ridersRes, itemsRes, eventsRes] = await Promise.all([
    supabase.from("delivery_orders").select("*").eq("id", id).maybeSingle(),
    supabase.from("riders").select("id, name, is_active").order("name"),
    supabase.from("delivery_order_items").select("*").eq("order_id", id).order("line_no"),
    supabase
      .from("delivery_events")
      .select("id, event, to_status, details, created_at")
      .eq("order_id", id)
      .order("created_at", { ascending: false }),
  ]);

  if (orderRes.error) console.error("delivery detail error:", orderRes.error);
  if (itemsRes.error) console.error("delivery items error:", itemsRes.error);
  const order = orderRes.data;
  if (!order) notFound();

  const status = String(order.status) as DeliveryStatus;
  const allRiders = (ridersRes.data ?? []).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    active: r.is_active !== false,
  }));
  const dispatchRiders = allRiders.filter((r) => r.active).map(({ id, name }) => ({ id, name }));
  const riderName = allRiders.find((r) => r.id === String(order.rider_id))?.name ?? null;
  const items = itemsRes.data ?? [];
  const events = eventsRes.data ?? [];

  const expected = num(order.expected_total);
  const collected = num(order.cash_collected);
  const diff = num(order.handover_difference);

  // Exchange lines: the rider reports empties the customer did not hand over.
  const exchangeLines = items
    .filter((i) => String(i.sale_type) === "exchange")
    .map((i) => ({
      lineNo: num(i.line_no),
      name: String(i.product_name ?? "Cylinder"),
      quantity: num(i.quantity),
    }));
  const owedTanks = items
    .filter((i) => String(i.sale_type) === "exchange" && num(i.borrowed_qty) > 0)
    .map((i) => ({ name: String(i.product_name ?? "Cylinder"), qty: num(i.borrowed_qty) }));
  const owedTotal = owedTanks.reduce((s, t) => s + t.qty, 0);

  return (
    <>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">
          {order.order_no ? deliveryNo(num(order.order_no)) : `Delivery #${id.slice(0, 8)}`}
        </h1>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[status] ?? ""}`}
        >
          {STATUS_LABEL[status] ?? status}
        </span>
      </div>

      {sp.sent === "0" ? (
        <p role="alert" className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          The order was saved, but it couldn&apos;t be sent out (for example, not enough stock).
          Choose a rider below to try again.
        </p>
      ) : null}

      <section className="mt-6 space-y-2 rounded-xl border border-neutral-200 bg-white p-4 text-sm">
        {order.customer_name ? (
          <p className="font-medium">{String(order.customer_name)}</p>
        ) : null}
        {order.address ? (
          <p>
            {String(order.address)}{" "}
            <a
              href={mapsUrl(String(order.address))}
              target="_blank"
              rel="noreferrer"
              className="text-orange-600 hover:underline"
            >
              Open map
            </a>
          </p>
        ) : null}
        {order.contact_phone ? (
          <p>
            <a href={`tel:${String(order.contact_phone)}`} className="hover:underline">
              {String(order.contact_phone)}
            </a>
          </p>
        ) : null}
        {order.note ? <p className="text-neutral-500">{String(order.note)}</p> : null}
        {riderName && status !== "pending" ? (
          <p className="text-neutral-500">Rider: {riderName}</p>
        ) : null}
      </section>

      {items.length > 0 ? (
        <section className="mt-4 divide-y divide-neutral-100 rounded-xl border border-neutral-200 bg-white text-sm">
          {items.map((i) => (
            <div key={String(i.id)} className="flex justify-between gap-3 p-3">
              <span>
                {num(i.quantity)} × {String(i.product_name ?? "Item")}{" "}
                <span className="text-neutral-500">
                  ({SALE_TYPE_SHORT[String(i.sale_type)] ?? String(i.sale_type)})
                </span>
                {num(i.borrowed_qty) > 0 ? (
                  <span className="mt-0.5 block text-xs text-amber-700">
                    {num(i.borrowed_qty)} empty not received
                  </span>
                ) : null}
              </span>
              <span>{peso.format(num(i.line_total))}</span>
            </div>
          ))}
          <div className="flex justify-between gap-3 p-3 font-semibold">
            <span>Total</span>
            <span>{peso.format(expected)}</span>
          </div>
        </section>
      ) : null}

      {status === "cancelled" ? (
        <p className="mt-4 rounded-xl bg-neutral-100 p-3 text-sm text-neutral-600">
          Cancelled
          {order.cancelled_at ? ` on ${dateTime.format(new Date(String(order.cancelled_at)))}` : ""}
          {order.cancel_reason ? `: ${String(order.cancel_reason)}` : ""}
        </p>
      ) : null}

      {status === "completed" ? (
        <section className="mt-4 space-y-1 rounded-xl border border-neutral-200 bg-white p-4 text-sm">
          <p>Cash collected by rider: {peso.format(collected)}</p>
          <p>Amount received: {peso.format(num(order.amount_received))}</p>
          {diff !== 0 ? (
            <p className="text-red-600">
              {diff < 0 ? "Short" : "Over"} by {peso.format(Math.abs(diff))}
            </p>
          ) : (
            <p className="text-emerald-700">Matched the expected amount.</p>
          )}
          {owedTotal > 0 ? (
            <p className="text-amber-700">
              {owedTotal} empty {owedTotal === 1 ? "cylinder was" : "cylinders were"} not handed over
              and {owedTotal === 1 ? "is" : "are"} recorded as borrowed.
            </p>
          ) : null}
        </section>
      ) : null}

      <div className="mt-8 space-y-4">
        {status === "pending" && isStaff ? (
          <DispatchForm id={id} riders={dispatchRiders} />
        ) : null}

        {status === "out_for_delivery" ? (
          <DeliveredForm id={id} expected={expected} exchangeLines={exchangeLines} />
        ) : null}

        {status === "delivered" && role === "owner" ? (
          <ConfirmForm
            id={id}
            expected={expected}
            collected={collected}
            riderName={riderName ?? "The rider"}
            owedTanks={owedTanks}
          />
        ) : null}
        {status === "delivered" && role !== "owner" ? (
          <p className="text-sm text-neutral-500">Waiting for the owner to confirm the payment.</p>
        ) : null}

        {(status === "pending" || status === "out_for_delivery") && isStaff ? (
          <CancelForm id={id} />
        ) : null}
      </div>

      {events.length > 0 ? (
        <details className="mt-8">
          <summary className="cursor-pointer text-sm text-neutral-500">History</summary>
          <ul className="mt-3 space-y-2 text-sm">
            {events.map((e) => (
              <li key={String(e.id)} className="flex justify-between gap-3">
                <span>
                  {String(e.event).replace(/_/g, " ")}
                  {e.details ? <span className="text-neutral-500"> · {String(e.details)}</span> : null}
                </span>
                <span className="shrink-0 text-neutral-500">
                  {dateTime.format(new Date(String(e.created_at)))}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </>
  );
}