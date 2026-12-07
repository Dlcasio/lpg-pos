export type DeliveryStatus =
  | "pending"
  | "out_for_delivery"
  | "delivered"
  | "completed"
  | "cancelled";

export const STATUS_LABEL: Record<DeliveryStatus, string> = {
  pending: "Pending",
  out_for_delivery: "Out for delivery",
  delivered: "Awaiting payment",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const STATUS_STYLE: Record<DeliveryStatus, string> = {
  pending: "bg-orange-50 text-orange-700",
  out_for_delivery: "bg-orange-100 text-orange-800",
  delivered: "bg-amber-50 text-amber-700",
  completed: "bg-emerald-50 text-emerald-700",
  cancelled: "bg-neutral-100 text-neutral-500",
};

export const TABS = [
  { key: "ongoing", label: "Ongoing", statuses: ["pending", "out_for_delivery"] },
  { key: "awaiting", label: "Awaiting payment", statuses: ["delivered"] },
  { key: "completed", label: "Completed", statuses: ["completed"] },
  { key: "cancelled", label: "Cancelled", statuses: ["cancelled"] },
] as const;

export type TabKey = (typeof TABS)[number]["key"];

export const TAB_STYLE: Record<TabKey, { box: string; dot: string }> = {
  ongoing: { box: "border-orange-200 bg-orange-50", dot: "bg-orange-500" },
  awaiting: { box: "border-amber-200 bg-amber-50", dot: "bg-amber-500" },
  completed: { box: "border-emerald-200 bg-emerald-50", dot: "bg-emerald-500" },
  cancelled: { box: "border-neutral-200 bg-neutral-50", dot: "bg-neutral-400" },
};

export const SALE_TYPE_SHORT: Record<string, string> = {
  exchange: "Exchange",
  new: "New cylinder",
  refill: "Refill",
  accessory: "Accessory",
  charge: "Fee",
};

export const peso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
});

export function deliveryNo(n: number) {
  return `D-${String(n).padStart(5, "0")}`;
}

export function mapsUrl(address: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

type SummaryItem = {
  product_name: string;
  quantity: number;
  sale_type: string;
  line_no?: number;
};

export function itemsSummary(items: SummaryItem[] | null | undefined) {
  if (!items || items.length === 0) return "—";
  const sorted = [...items].sort((a, b) => (a.line_no ?? 0) - (b.line_no ?? 0));
  const main = sorted.filter((i) => i.sale_type !== "charge");
  const first = main[0] ?? sorted[0];
  const kind = SALE_TYPE_SHORT[first.sale_type] ?? first.sale_type;
  return (
    `${first.quantity} × ${first.product_name} (${kind})` +
    (sorted.length > 1 ? ` +${sorted.length - 1} more` : "")
  );
}