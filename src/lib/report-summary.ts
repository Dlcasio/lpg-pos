import type { Report } from "./reports";

const peso = (n: number) =>
  "₱" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const longDate = (key: string) =>
  new Date(`${key}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
const hourName = (h: number) => `${h % 12 || 12}:00 ${h < 12 ? "AM" : "PM"}`;

/** A short, plain-English summary used at the top of the printed report and the Excel file. */
export function executiveSummary(r: Report): string {
  const k = r.kpi;
  const single = r.startKey === r.endKey;
  const when = single
    ? `On ${longDate(r.startKey)}`
    : `Between ${longDate(r.startKey)} and ${longDate(r.endKey)}`;

  if (k.count === 0) return `${when}, no sales were recorded.`;

  const parts: string[] = [];

  let first = `${when}, the business recorded ${peso(k.total)} in sales across ${k.count.toLocaleString("en-US")} ${k.count === 1 ? "transaction" : "transactions"}`;
  if (k.change !== null) {
    first += `, ${k.change >= 0 ? "up" : "down"} ${Math.abs(k.change * 100).toFixed(1)}% from the previous ${single ? "day" : "period"} (${peso(k.prevTotal)})`;
  }
  parts.push(first + ".");

  let second = `The average sale was ${peso(k.average)}`;
  if (r.granularity === "hour") {
    if (k.busiestHour) second += `, and the busiest hour was ${hourName(k.busiestHour.hour)} with ${peso(k.busiestHour.total)}`;
  } else {
    second += `, with daily sales averaging ${peso(k.dailyAverage)}`;
    if (k.bestDay) second += `. The strongest day was ${longDate(k.bestDay.key)} at ${peso(k.bestDay.total)}`;
  }
  parts.push(second + ".");

  const top = r.topCustomers[0];
  if (top && top.name !== "No customer recorded" && k.total > 0) {
    parts.push(`${top.name} was the largest customer, contributing ${(top.share * 100).toFixed(1)}% of sales.`);
  }

  if (r.deposits.count > 0) {
    parts.push(
      `${r.deposits.count} ${r.deposits.count === 1 ? "cylinder is" : "cylinders are"} currently held by customers, representing ${peso(r.deposits.amount)} in deposits.`,
    );
  }

  return parts.join(" ");
}
