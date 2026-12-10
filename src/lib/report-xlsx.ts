import ExcelJS from "exceljs";
import type { Report } from "./reports";
import { executiveSummary } from "./report-summary";

// ── Palette & type ───────────────────────────────────────────
const FONT = "Arial";
const INK = "FF111827";
const HEAD = "FF1F2937";
const ACCENT = "FFEA580C";
const ZEBRA = "FFF8FAFC";
const TOTAL = "FFFFF7ED";
const LINE = "FFE2E8F0";
const MUTED = "FF64748B";
const WHITE = "FFFFFFFF";
const GOOD = "FF15803D";
const BAD = "FFB91C1C";

const PESO = '"₱"#,##0.00';
const PESO_DASH = '"₱"#,##0.00;-"₱"#,##0.00;"–"';
const INT = "#,##0";
const PCT = "0.0%";
const DATE = "dd mmm yyyy";

type Cell = string | number | Date | null;

const font = (o: Partial<ExcelJS.Font> = {}): Partial<ExcelJS.Font> => ({
  name: FONT,
  size: 10,
  color: { argb: "FF1F2937" },
  ...o,
});
const fill = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const col = (n: number) => String.fromCharCode(64 + n);
const pad = (n: number) => String(n).padStart(2, "0");
const hourRange = (h: number) => `${pad(h)}:00 – ${pad((h + 1) % 24)}:00`;
const toDate = (key: string) => new Date(`${key}T00:00:00Z`);
const longDate = (key: string) =>
  toDate(key).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const monthName = (key: string) =>
  toDate(`${key}-01`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const esc = (s: string) => s.replace(/&/g, "&&"); // header/footer codes use "&"

// ── Building blocks ──────────────────────────────────────────

// Report title block: business name, report title, period, accent strip.
function banner(ws: ExcelJS.Worksheet, business: string, title: string, subtitle: string, lastCol: number) {
  ws.getRow(1).height = 6;
  const rows: [number, number][] = [
    [2, 24],
    [3, 38],
    [4, 22],
    [5, 4],
  ];
  for (const [row, h] of rows) {
    ws.getRow(row).height = h;
    ws.mergeCells(row, 2, row, lastCol);
    for (let c = 2; c <= lastCol; c++) ws.getCell(row, c).fill = fill(row === 5 ? ACCENT : INK);
  }
  const b = ws.getCell(2, 2);
  b.value = business.toUpperCase();
  b.font = font({ size: 9, bold: true, color: { argb: "FFFDBA74" } });
  b.alignment = { vertical: "bottom", indent: 1 };
  const t = ws.getCell(3, 2);
  t.value = title;
  t.font = font({ size: 22, bold: true, color: { argb: WHITE } });
  t.alignment = { vertical: "middle", indent: 1 };
  const s = ws.getCell(4, 2);
  s.value = subtitle;
  s.font = font({ size: 10, color: { argb: "FFCBD5E1" } });
  s.alignment = { vertical: "top", indent: 1 };
}

function section(ws: ExcelJS.Worksheet, r: number, text: string, lastCol: number) {
  ws.getRow(r).height = 26;
  const c = ws.getCell(r, 2);
  c.value = text;
  c.font = font({ size: 11, bold: true, color: { argb: ACCENT } });
  c.alignment = { vertical: "bottom" };
  for (let i = 2; i <= lastCol; i++) {
    ws.getCell(r, i).border = { bottom: { style: "thin", color: { argb: ACCENT } } };
  }
  return r + 1;
}

// Header + zebra rows + optional total row (live SUM formulas).
function table(
  ws: ExcelJS.Worksheet,
  r: number,
  headers: string[],
  rows: Cell[][],
  fmts: (string | undefined)[],
  totals?: ("sum" | string | number | null)[],
): number {
  const c0 = 2;
  ws.getRow(r).height = 22;
  headers.forEach((h, i) => {
    const c = ws.getCell(r, c0 + i);
    c.value = h;
    c.font = font({ bold: true, color: { argb: WHITE } });
    c.fill = fill(HEAD);
    c.alignment = { vertical: "middle", horizontal: i === 0 ? "left" : "right", indent: 1 };
  });
  const first = r + 1;
  rows.forEach((row, ri) => {
    const rr = first + ri;
    ws.getRow(rr).height = 20;
    row.forEach((v, i) => {
      const c = ws.getCell(rr, c0 + i);
      c.value = v;
      if (fmts[i]) c.numFmt = fmts[i]!;
      c.font = font();
      c.alignment = { vertical: "middle", horizontal: i === 0 ? "left" : "right", indent: 1 };
      c.border = { bottom: { style: "hair", color: { argb: LINE } } };
      if (ri % 2 === 1) c.fill = fill(ZEBRA);
    });
  });
  let next = first + rows.length;
  if (totals && rows.length > 0) {
    ws.getRow(next).height = 22;
    totals.forEach((t, i) => {
      const c = ws.getCell(next, c0 + i);
      if (t === "sum") {
        const L = col(c0 + i);
        const result = rows.reduce((s, row) => s + (Number(row[i]) || 0), 0);
        c.value = { formula: `SUM(${L}${first}:${L}${next - 1})`, result };
      } else {
        c.value = t;
      }
      if (fmts[i]) c.numFmt = fmts[i]!;
      c.font = font({ bold: true });
      c.fill = fill(TOTAL);
      c.alignment = { vertical: "middle", horizontal: i === 0 ? "left" : "right", indent: 1 };
      c.border = { top: { style: "thin", color: { argb: ACCENT } } };
    });
    next += 1;
  }
  return next;
}

// Four "cards": small caption, big figure, one-line comment.
function kpiStrip(
  ws: ExcelJS.Worksheet,
  r: number,
  cards: { label: string; value: number; fmt: string; sub: string; subColor?: string }[],
) {
  const gap = { style: "medium", color: { argb: WHITE } } as const;
  ws.getRow(r).height = 20;
  ws.getRow(r + 1).height = 32;
  ws.getRow(r + 2).height = 20;
  cards.forEach((c, i) => {
    const x = 2 + i;
    const l = ws.getCell(r, x);
    l.value = c.label.toUpperCase();
    l.font = font({ size: 8, bold: true, color: { argb: MUTED } });
    l.border = { top: { style: "medium", color: { argb: ACCENT } }, left: gap, right: gap };
    const v = ws.getCell(r + 1, x);
    v.value = c.value;
    v.numFmt = c.fmt;
    v.font = font({ size: 16, bold: true, color: { argb: INK } });
    v.border = { left: gap, right: gap };
    const s = ws.getCell(r + 2, x);
    s.value = c.sub;
    s.font = font({ size: 8, bold: !!c.subColor, color: { argb: c.subColor ?? MUTED } });
    s.border = { left: gap, right: gap };
    for (const cell of [l, v, s]) {
      cell.fill = fill(ZEBRA);
      cell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    }
  });
  return r + 3;
}

function signOff(ws: ExcelJS.Worksheet, r: number) {
  ws.getRow(r).height = 36;
  ws.getRow(r + 1).height = 16;
  for (const [a, b, label] of [
    [2, 3, "Prepared by (name, signature, date)"],
    [4, 5, "Reviewed by (name, signature, date)"],
  ] as const) {
    ws.mergeCells(r, a, r, b);
    ws.mergeCells(r + 1, a, r + 1, b);
    for (let c = a; c <= b; c++) {
      ws.getCell(r, c).border = { bottom: { style: "thin", color: { argb: "FF9CA3AF" } } };
    }
    const t = ws.getCell(r + 1, a);
    t.value = label;
    t.font = font({ size: 8, color: { argb: MUTED } });
    t.alignment = { vertical: "top" };
  }
  return r + 2;
}

function pageSetup(business: string, title: string, titlesRow?: string): Partial<ExcelJS.PageSetup> {
  void business;
  void title;
  return {
    paperSize: 9,
    orientation: "portrait",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    horizontalCentered: true,
    margins: { left: 0.5, right: 0.5, top: 0.75, bottom: 0.75, header: 0.3, footer: 0.3 },
    ...(titlesRow ? { printTitlesRow: titlesRow } : {}),
  };
}

function headerFooter(ws: ExcelJS.Worksheet, business: string, title: string) {
  ws.headerFooter.oddHeader = `&L&8&B${esc(business)}&R&8${esc(title)}`;
  ws.headerFooter.oddFooter = "&L&8Confidential – for internal use&C&8Page &P of &N&R&8Printed &D";
}

// ── Workbook ─────────────────────────────────────────────────

export async function buildWorkbook(report: Report, businessName: string) {
  const wb = new ExcelJS.Workbook();
  wb.creator = businessName;
  wb.company = businessName;
  wb.created = new Date();
  wb.title = `Sales Report – ${report.label}`;

  const k = report.kpi;
  const isHour = report.granularity === "hour";
  const period =
    report.startKey === report.endKey
      ? longDate(report.startKey)
      : `${longDate(report.startKey)} – ${longDate(report.endKey)}`;
  const generated = new Date(report.generatedAt).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  });
  const nDays = report.days.length;

  // ───────── Sheet 1: Report ─────────
  const ws = wb.addWorksheet("Report", {
    views: [{ showGridLines: false }],
    properties: { tabColor: { argb: ACCENT } },
    pageSetup: pageSetup(businessName, "Sales Report"),
  });
  headerFooter(ws, businessName, "Sales Report");
  ws.columns = [{ width: 2 }, { width: 30 }, { width: 20 }, { width: 22 }, { width: 20 }, { width: 2 }];
  const LAST = 5;

  banner(ws, businessName, "SALES REPORT", `${report.label}  ·  ${period}`, LAST);

  // Report details
  let r = 7;
  const meta: [string, string, string, string][] = [
    ["Reporting period", period, "", ""],
    ["Report type", "Sales summary", "Prepared on", generated],
    ["Currency", "Philippine peso (₱)", "Time zone", "Asia/Manila"],
  ];
  meta.forEach(([l1, v1, l2, v2], i) => {
    ws.getRow(r).height = 18;
    const a = ws.getCell(r, 2);
    a.value = l1;
    a.font = font({ color: { argb: MUTED } });
    if (i === 0) {
      ws.mergeCells(r, 3, r, LAST);
      const b = ws.getCell(r, 3);
      b.value = v1;
      b.font = font({ bold: true });
    } else {
      const b = ws.getCell(r, 3);
      b.value = v1;
      b.font = font({ bold: true });
      const c = ws.getCell(r, 4);
      c.value = l2;
      c.font = font({ color: { argb: MUTED } });
      c.alignment = { horizontal: "right", indent: 1 };
      const d = ws.getCell(r, 5);
      d.value = v2;
      d.font = font({ bold: true });
    }
    r++;
  });
  for (let c = 2; c <= LAST; c++) ws.getCell(r - 1, c).border = { bottom: { style: "thin", color: { argb: LINE } } };

  // Executive summary
  r = section(ws, r + 1, "EXECUTIVE SUMMARY", LAST);
  const summary = executiveSummary(report);
  ws.mergeCells(r, 2, r, LAST);
  const sc = ws.getCell(r, 2);
  sc.value = summary;
  sc.font = font({ size: 10.5 });
  sc.alignment = { wrapText: true, vertical: "top" };
  ws.getRow(r).height = Math.max(34, Math.ceil(summary.length / 88) * 15 + 8);
  r += 2;

  // KPI strip
  const change =
    k.change === null
      ? { text: "No sales in the previous period", color: undefined }
      : {
          text: `${k.change >= 0 ? "▲" : "▼"} ${Math.abs(k.change * 100).toFixed(1)}% vs previous ${isHour ? "day" : "period"}`,
          color: k.change >= 0 ? GOOD : BAD,
        };
  r = kpiStrip(ws, r, [
    { label: "Total sales", value: k.total, fmt: PESO, sub: change.text, subColor: change.color },
    {
      label: "Transactions",
      value: k.count,
      fmt: INT,
      sub: isHour ? "Sales recorded" : `${(nDays ? k.count / nDays : 0).toFixed(1)} per day`,
    },
    { label: "Average sale", value: k.average, fmt: PESO, sub: "Per transaction" },
    isHour
      ? {
          label: "Busiest hour",
          value: k.busiestHour?.total ?? 0,
          fmt: PESO,
          sub: k.busiestHour ? hourRange(k.busiestHour.hour) : "–",
        }
      : {
          label: "Best day",
          value: k.bestDay?.total ?? 0,
          fmt: PESO,
          sub: k.bestDay ? longDate(k.bestDay.key) : "–",
        },
  ]);

  // 1. Sales by hour / month
  if (isHour) {
    r = section(ws, r + 1, "1.  SALES BY HOUR", LAST);
    r = table(
      ws,
      r,
      ["Hour", "Transactions", "Sales", "Share"],
      report.hours
        .filter((h) => h.count > 0)
        .map((h) => [hourRange(h.hour), h.count, h.total, k.total > 0 ? h.total / k.total : 0]),
      [undefined, INT, PESO, PCT],
      ["Total", "sum", "sum", "sum"],
    );
  } else {
    r = section(ws, r + 1, "1.  SALES BY MONTH", LAST);
    r = table(
      ws,
      r,
      ["Month", "Transactions", "Sales", "Share"],
      report.months.map((m) => [monthName(m.key), m.count, m.total, k.total > 0 ? m.total / k.total : 0]),
      [undefined, INT, PESO, PCT],
      ["Total", "sum", "sum", "sum"],
    );
  }

  // 2. Top customers
  r = section(ws, r + 1, "2.  TOP CUSTOMERS", LAST);
  if (report.topCustomers.length === 0) {
    ws.getCell(r, 2).value = "No sales in this period.";
    ws.getCell(r, 2).font = font({ italic: true, color: { argb: MUTED } });
    r++;
  } else {
    r = table(
      ws,
      r,
      ["Customer", "Transactions", "Sales", "Share"],
      report.topCustomers.map((c) => [c.name, c.count, c.total, c.share]),
      [undefined, INT, PESO, PCT],
    );
  }

  // 3. Deposits
  r = section(ws, r + 1, "3.  CYLINDER DEPOSITS HELD (AS OF TODAY)", LAST);
  if (report.deposits.byProduct.length === 0) {
    ws.getCell(r, 2).value = "No cylinders are currently held.";
    ws.getCell(r, 2).font = font({ italic: true, color: { argb: MUTED } });
    r++;
  } else {
    r = table(
      ws,
      r,
      ["Product", "Cylinders", "Deposit"],
      report.deposits.byProduct.map((p) => [p.name, p.count, p.amount]),
      [undefined, INT, PESO],
      ["Total", "sum", "sum"],
    );
  }

  // 4. Utang collected
  r = section(ws, r + 1, "4.  UTANG COLLECTED (NOT INCLUDED IN SALES)", LAST);
  r = table(
    ws,
    r,
    ["Item", "Payments", "Amount"],
    [["Customer utang payments received (cash and GCash)", report.utang.count, report.utang.amount]],
    [undefined, INT, PESO],
  );

  // Sign-off + notes
  r = section(ws, r + 1, "SIGN-OFF", LAST);
  r = signOff(ws, r + 1);

  r += 1;
  ws.mergeCells(r, 2, r + 2, LAST);
  const note = ws.getCell(r, 2);
  note.value =
    "Notes: Utang collected is money received on earlier credit sales and is not part of total sales. Figures come from recorded sales and are grouped by Philippine calendar day. " +
    "The previous period is the window of equal length immediately before the reporting period. " +
    "Deposits show cylinders held at the time of export and are not limited to the reporting period.";
  note.font = font({ size: 8, italic: true, color: { argb: MUTED } });
  note.alignment = { wrapText: true, vertical: "top" };

  // ───────── Sheet 2: Daily (or Hourly) detail ─────────
  const HEADER_ROW = 7;
  const wd = wb.addWorksheet(isHour ? "Hourly Sales" : "Daily Sales", {
    views: [{ state: "frozen", ySplit: HEADER_ROW, showGridLines: false }],
    properties: { tabColor: { argb: "FF475569" } },
    pageSetup: pageSetup(businessName, "Sales Report", `${HEADER_ROW}:${HEADER_ROW}`),
  });
  headerFooter(wd, businessName, isHour ? "Hourly Sales" : "Daily Sales");
  const lastCol = isHour ? 5 : 6;
  wd.columns = isHour
    ? [{ width: 2 }, { width: 22 }, { width: 14 }, { width: 18 }, { width: 20 }, { width: 2 }]
    : [{ width: 2 }, { width: 16 }, { width: 14 }, { width: 16 }, { width: 18 }, { width: 20 }, { width: 2 }];
  banner(wd, businessName, isHour ? "HOURLY SALES" : "DAILY SALES", period, lastCol);
  wd.getRow(6).height = 8;

  let cum = 0;
  const round = (n: number) => Math.round(n * 100) / 100;
  const dEnd = isHour
    ? table(
        wd,
        HEADER_ROW,
        ["Hour", "Transactions", "Sales", "Cumulative sales"],
        report.hours.map((h) => {
          cum += h.total;
          return [hourRange(h.hour), h.count, h.total, round(cum)];
        }),
        [undefined, INT, PESO_DASH, PESO_DASH],
        ["Total", "sum", "sum", null],
      )
    : table(
        wd,
        HEADER_ROW,
        ["Date", "Weekday", "Transactions", "Sales", "Cumulative sales"],
        report.days.map((d) => {
          cum += d.total;
          return [
            toDate(d.key),
            toDate(d.key).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" }),
            d.count,
            d.total,
            round(cum),
          ];
        }),
        [DATE, undefined, INT, PESO_DASH, PESO_DASH],
        ["Total", null, "sum", "sum", null],
      );
  wd.autoFilter = { from: { row: HEADER_ROW, column: 2 }, to: { row: HEADER_ROW, column: lastCol } };
  if (!isHour) {
    for (let rr = HEADER_ROW + 1; rr < dEnd; rr++) {
      wd.getCell(rr, 2).alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    }
  }

  return wb.xlsx.writeBuffer();
}
