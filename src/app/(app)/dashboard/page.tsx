import Link from "next/link";
import { FileText, Info, Package, Plus, ShoppingCart, Truck } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { streamed } from "@/components/streamed";
import { SalesChart } from "@/components/dashboard/sales-chart";
import {
  ActivityFeed,
  Card,
  DeliveryList,
  KpiCard,
  ReceivablesList,
  StockLevels,
  ViewAll,
  d,
} from "@/components/dashboard/widgets";
import { buildSampleDashboard } from "@/lib/dashboard-sample";

function greetingFor(now: Date) {
  const h =
    Number(
      new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        hour12: false,
        timeZone: "Asia/Manila",
      }).format(now),
    ) % 24;
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export default streamed(async function DashboardPage() {
  const ctx = await requireRole(["owner", "cashier"]);

  const now = new Date();
  const data = buildSampleDashboard(now);

  const firstName =
    ctx.profile.fullName?.trim().split(" ")[0] ||
    ctx.email?.split("@")[0] ||
    "there";

  const dateLabel = now.toLocaleDateString("en-PH", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Manila",
  });

  const v = data.values;
  const todaySales = v[v.length - 1];
  const lastWeekSame = v[v.length - 8];
  const salesDelta = ((todaySales - lastWeekSame) / lastWeekSame) * 100;

  const inProgress = data.deliveries.filter(
    (x) => x.status === "on_the_way" || x.status === "assigned",
  ).length;
  const completed = data.deliveries.filter((x) => x.status === "delivered").length;
  const lowStock = data.stock.filter((s) => s.full <= s.lowAt).length;
  const unpaid = data.receivables.reduce((a, r) => a + r.balance, 0);

  return (
    <div className="mx-auto max-w-6xl pb-10">
      {/* Header */}
      <div
        className="gp-fade-up flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
        style={d(0)}
      >
        <div>
          <p className="text-sm font-medium text-orange-600">{dateLabel}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-neutral-900 sm:text-3xl">
            {greetingFor(now)}, {firstName}
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            Here&apos;s how {ctx.storeName} is doing today.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/deliveries"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:border-neutral-300 hover:bg-neutral-50"
          >
            <Truck className="size-4" aria-hidden="true" />
            New delivery
          </Link>
          <Link
            href="/sales"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-orange-600 px-4 text-sm font-medium text-white shadow-sm shadow-orange-600/20 transition hover:bg-orange-700 active:scale-[0.98]"
          >
            <Plus className="size-4" aria-hidden="true" />
            New sale
          </Link>
        </div>
      </div>

      {/* Sample data notice */}
      <div
        className="gp-fade-up mt-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        style={d(60)}
      >
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>
          <span className="font-medium">Sample data.</span> These figures are
          placeholders until the Sales, Deliveries, Inventory and Customers
          modules are connected.
        </p>
      </div>

      {/* KPIs */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Today's sales"
          icon={ShoppingCart}
          tone="orange"
          value={todaySales}
          prefix="₱"
          delta={salesDelta}
          hint="vs same day last week"
          spark={data.sparks.sales}
          delay={120}
        />
        <KpiCard
          label="Deliveries in progress"
          icon={Truck}
          tone="sky"
          value={inProgress}
          hint={`${completed} completed today`}
          spark={data.sparks.deliveries}
          delay={190}
        />
        <KpiCard
          label="Low stock"
          icon={Package}
          tone="amber"
          value={lowStock}
          hint={`of ${data.stock.length} cylinder types`}
          spark={data.sparks.lowStock}
          delay={260}
        />
        <KpiCard
          label="Unpaid balances"
          icon={FileText}
          tone="rose"
          value={unpaid}
          prefix="₱"
          delta={6.4}
          invertDelta
          hint="across all customers"
          spark={data.sparks.unpaid}
          delay={330}
        />
      </div>

      {/* Chart + stock */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <SalesChart className="lg:col-span-2" labels={data.labels} values={data.values} />
        <Card
          title="Cylinder stock"
          subtitle="Full vs empty, per product"
          action={<ViewAll href="/inventory" />}
          delay={460}
        >
          <StockLevels items={data.stock} />
        </Card>
      </div>

      {/* Deliveries + unpaid */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card
          className="lg:col-span-2"
          title="Today's deliveries"
          subtitle={`${inProgress} in progress · ${completed} completed`}
          action={<ViewAll href="/deliveries" />}
          delay={520}
        >
          <DeliveryList items={data.deliveries} />
        </Card>
        <Card
          title="Unpaid balances"
          subtitle="Customers with open credit"
          action={<ViewAll href="/customers" />}
          delay={580}
        >
          <ReceivablesList items={data.receivables} />
        </Card>
      </div>

      {/* Activity */}
      <Card className="mt-4" title="Recent activity" subtitle="Latest across your store" delay={640}>
        <ActivityFeed items={data.activity} />
      </Card>
    </div>
  );
});