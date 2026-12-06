// SAMPLE DATA ONLY. Replace buildSampleDashboard() with real Supabase
// queries once Sales, Deliveries, Inventory and Customers are built.

export type DeliveryStatus = "pending" | "assigned" | "on_the_way" | "delivered";

export type SampleDelivery = {
  id: string;
  customer: string;
  area: string;
  rider: string | null;
  items: string;
  status: DeliveryStatus;
  time: string;
};

export type SampleStock = {
  name: string;
  full: number;
  empty: number;
  capacity: number;
  lowAt: number;
};

export type SampleReceivable = { customer: string; balance: number; days: number };

export type ActivityKind = "sale" | "payment" | "delivery" | "stock" | "customer";
export type SampleActivity = {
  kind: ActivityKind;
  title: string;
  detail: string;
  when: string;
};

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildSampleDashboard(now: Date) {
  const rand = rng(20260);
  const labels: string[] = [];
  const values: number[] = [];

  for (let i = 0; i < 60; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() - (59 - i));
    labels.push(
      d.toLocaleDateString("en-PH", {
        month: "short",
        day: "numeric",
        timeZone: "Asia/Manila",
      }),
    );
    const dow = d.getDay();
    const weekend = dow === 0 || dow === 6 ? 0.82 : 1;
    const trend = 1 + i * 0.006;
    const noise = 0.88 + rand() * 0.28;
    values.push(Math.round((21000 * weekend * trend * noise) / 10) * 10);
  }

  const stock: SampleStock[] = [
    { name: "2.7 kg Mini", full: 38, empty: 22, capacity: 80, lowAt: 20 },
    { name: "11 kg Standard", full: 14, empty: 46, capacity: 90, lowAt: 20 },
    { name: "22 kg Standard", full: 18, empty: 12, capacity: 40, lowAt: 10 },
    { name: "50 kg Industrial", full: 5, empty: 6, capacity: 20, lowAt: 6 },
  ];

  const deliveries: SampleDelivery[] = [
    { id: "D-1042", customer: "Santos Eatery", area: "Poblacion", rider: "Mark R.", items: "3 × 22 kg", status: "on_the_way", time: "ETA 10:45" },
    { id: "D-1041", customer: "Reyes Household", area: "Brgy. San Jose", rider: "Joel D.", items: "1 × 11 kg", status: "on_the_way", time: "ETA 11:10" },
    { id: "D-1040", customer: "Lopez Carinderia", area: "Zone 2", rider: "Mark R.", items: "2 × 11 kg", status: "assigned", time: "Leaves 11:30" },
    { id: "D-1039", customer: "Dela Cruz Bakery", area: "Poblacion", rider: null, items: "4 × 22 kg", status: "pending", time: "Due 12:00" },
    { id: "D-1038", customer: "Garcia Household", area: "Brgy. Mabini", rider: "Joel D.", items: "1 × 11 kg", status: "delivered", time: "9:20 AM" },
    { id: "D-1037", customer: "Bautista Canteen", area: "Zone 5", rider: "Mark R.", items: "2 × 22 kg", status: "delivered", time: "8:45 AM" },
  ];

  const receivables: SampleReceivable[] = [
    { customer: "Dela Cruz Bakery", balance: 12400, days: 12 },
    { customer: "Lopez Carinderia", balance: 8650, days: 6 },
    { customer: "Santos Eatery", balance: 5200, days: 3 },
    { customer: "Reyes Household", balance: 1800, days: 21 },
  ];

  const activity: SampleActivity[] = [
    { kind: "sale", title: "Sale #2381 · ₱1,850", detail: "2 × 11 kg · Walk-in", when: "4 min ago" },
    { kind: "payment", title: "Payment received · ₱5,000", detail: "Dela Cruz Bakery", when: "22 min ago" },
    { kind: "delivery", title: "Delivery D-1038 completed", detail: "Garcia Household · Joel D.", when: "1 hr ago" },
    { kind: "stock", title: "Stock received · 40 cylinders", detail: "11 kg Standard · supplier delivery", when: "2 hr ago" },
    { kind: "customer", title: "New customer added", detail: "Bautista Canteen", when: "3 hr ago" },
    { kind: "sale", title: "Sale #2380 · ₱3,400", detail: "2 × 22 kg · Lopez Carinderia (credit)", when: "3 hr ago" },
  ];

  const sparks = {
    sales: values.slice(-14),
    deliveries: [2, 3, 2, 4, 3, 5, 4, 6, 5, 4, 3, 4, 3, 3],
    lowStock: [1, 1, 2, 1, 2, 2, 2, 3, 2, 2, 3, 2, 2, 2],
    unpaid: [19, 20, 22, 21, 23, 24, 23, 25, 26, 27, 26, 28, 28, 28],
  };

  return { labels, values, stock, deliveries, receivables, activity, sparks };
}