import ExcelJS from "exceljs";
import { SIZES, type DailyReport, type InvRow } from "@/lib/daily-sheet";

const thin = { style: "thin" as const, color: { argb: "FF000000" } };
const BOX = { top: thin, left: thin, bottom: thin, right: thin };
const solid = (argb: string) => ({ type: "pattern" as const, pattern: "solid" as const, fgColor: { argb } });
const PEACH = solid("FFF8CBAD");
const SKY = solid("FF9DC3E6");
const PESO = "#,##0.00";
const PAD_TO = 40;

const dateText = (day: string) => {
  const [y, m, d] = day.split("-");
  return `${m}/${d}/${y}`;
};

function titleBlock(ws: ExcelJS.Worksheet, lastCol: number, lines: string[]) {
  lines.forEach((text, i) => {
    const row = i + 1;
    ws.mergeCells(row, 1, row, lastCol);
    const cell = ws.getCell(row, 1);
    cell.value = text;
    cell.alignment = { horizontal: "center" };
    cell.font = { bold: true, size: i === 0 ? 14 : 11 };
  });
}

function boxRow(row: ExcelJS.Row, lastCol: number) {
  for (let c = 1; c <= lastCol; c++) row.getCell(c).border = BOX;
}

function headRow(row: ExcelJS.Row, lastCol: number) {
  for (let c = 1; c <= lastCol; c++) {
    const cell = row.getCell(c);
    cell.border = BOX;
    cell.font = { bold: true, size: 9 };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  }
}

export async function buildDailyWorkbook(r: DailyReport, business: string) {
  const wb = new ExcelJS.Workbook();
  wb.creator = business;
  wb.created = new Date(r.generatedAt);
  const sizes = SIZES.map(String);
  const page = {
    orientation: "portrait" as const,
    paperSize: 9,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
  };

  /* ───── Sheet 1: Daily Transaction Record ───── */
  const ws = wb.addWorksheet("Daily Transactions", { pageSetup: page });
  ws.columns = [
    { width: 24 },
    { width: 6.5 }, { width: 6.5 }, { width: 6.5 }, { width: 6.5 },
    { width: 12 }, { width: 15 },
    { width: 13 }, { width: 12 }, { width: 11 }, { width: 12 },
    { width: 8 }, { width: 8 }, { width: 14 },
  ];
  titleBlock(ws, 14, [business, "DAILY TRANSACTION RECORD", `DATE: ${dateText(r.day)}`]);

  ws.mergeCells("A5:A6");
  ws.mergeCells("B5:G5");
  ws.mergeCells("H5:K5");
  ws.mergeCells("L5:N5");
  ws.getCell("A5").value = "CUSTOMER'S NAME";
  ws.getCell("B5").value = "ITEM(S) QUANTITY";
  ws.getCell("H5").value = "AMOUNT PESO";
  ws.getCell("L5").value = "REMARKS";
  [
    ...sizes.map((s) => `${s}kg`),
    "B.NEW (KG)", "ACCESSORIES", "CASH SALES", "GCASH", "A/R", "A/R PAYMENT", "B.C (KG)", "R.C (KG)", "NOTES",
  ].forEach((h, i) => (ws.getCell(6, i + 2).value = h));
  headRow(ws.getRow(5), 14);
  headRow(ws.getRow(6), 14);
  ws.getCell("A5").alignment = { horizontal: "left", vertical: "bottom" };
  ws.getCell("I6").fill = SKY;
  for (const a of ["J6", "K6"]) ws.getCell(a).font = { bold: true, size: 9, color: { argb: "FFC00000" } };

  const first = 7;
  const total = Math.max(PAD_TO, r.rows.length);
  for (let i = 0; i < total; i++) {
    const row = r.rows[i];
    const x = ws.addRow(
      row
        ? [
            row.name,
            ...sizes.map((s) => row.qty[s] || null),
            row.brandNew || null,
            row.accessories || null,
            row.cash || (row.gcash || row.ar ? "-" : null),
            row.gcash || null,
            row.ar || null,
            row.arPayment || null,
            row.bc || null,
            row.rc || null,
            row.notes || null,
          ]
        : [],
    );
    x.height = 17;
    boxRow(x, 14);
    for (let c = 2; c <= 7; c++) x.getCell(c).alignment = { horizontal: "center" };
    for (let c = 8; c <= 11; c++) {
      x.getCell(c).numFmt = PESO;
      x.getCell(c).alignment = { horizontal: "right" };
    }
    x.getCell(12).alignment = { horizontal: "center" };
    x.getCell(13).alignment = { horizontal: "center" };
  }
  const last = first + total - 1;

  const tot = ws.addRow(["TOTAL"]);
  const sum = (col: string, value: number) => ({ formula: `SUM(${col}${first}:${col}${last})`, result: value });
  sizes.forEach((s, i) => {
    tot.getCell(2 + i).value = sum(String.fromCharCode(66 + i), r.totals.qty[s] ?? 0);
    tot.getCell(2 + i).alignment = { horizontal: "center" };
  });
  tot.getCell(8).value = sum("H", r.totals.cash);
  tot.getCell(9).value = sum("I", r.totals.gcash);
  tot.getCell(10).value = sum("J", r.totals.ar);
  tot.getCell(11).value = sum("K", r.totals.arPayment);
  for (let c = 8; c <= 11; c++) tot.getCell(c).numFmt = PESO;
  boxRow(tot, 14);
  for (let c = 1; c <= 14; c++) tot.getCell(c).font = { bold: true };
  ws.views = [{ state: "frozen", ySplit: 6 }];

  /* ───── Sheet 2: Inventory & Peso Sales Report ───── */
  const wi = wb.addWorksheet("Inventory & Sales", { pageSetup: page });
  const showAdj = [...r.cylinders, ...r.accessories].some((x) => x.adjust !== 0);
  const heads = [
    "BEGINNING INVENTORY", "QTY. SALES", "BRAND NEW", "BORROWED CYLINDER", "RETURNED CYLINDER",
    "PURCHASES", "PLANT REFILL", "SWAPPING", ...(showAdj ? ["ADJUST."] : []), "ENDING INVENTORY",
  ];
  const cols = 1 + heads.length;
  wi.columns = [{ width: 36 }, ...heads.map(() => ({ width: 12.5 }))];
  titleBlock(wi, cols, [business, "LPG CYLINDERS, ACCESSORIES INVENTORY & PESO SALES REPORT", `DATE: ${dateText(r.day)}`]);

  let line = 5;
  const h = wi.getRow(line++);
  h.values = ["", ...heads];
  h.height = 32;
  headRow(h, cols);

  const put = (x: InvRow, shade: boolean) => {
    const row = wi.getRow(line++);
    row.values = [
      x.label, x.beginning, x.sales || null, x.brandNew || null, x.borrowed || null, x.returned || null,
      x.purchases || null, x.refill || null, null,
      ...(showAdj ? [x.adjust || null] : []),
      x.ending,
    ];
    boxRow(row, cols);
    if (shade) for (let c = 1; c <= cols; c++) row.getCell(c).fill = PEACH;
    for (let c = 2; c <= cols; c++) row.getCell(c).alignment = { horizontal: "center" };
    row.getCell(1).font = { bold: true };
    row.getCell(cols).font = { bold: true };
  };
  r.cylinders.forEach((x) => put(x, x.filled));

  const acc = wi.getRow(line++);
  acc.getCell(1).value = "ACCESSORIES";
  boxRow(acc, cols);
  acc.getCell(1).font = { bold: true };
  r.accessories.forEach((x) => put(x, false));

  const cash = r.cash;
  const lines: [string, number][] = [
    ["PREVIOUS BALANCE", cash.previous],
    ["CASH SALES", cash.cashSales],
    ["A/R PAYMENT (+)", cash.arPayment],
    ["ADD'L CAPITAL (+)", cash.capital],
    ["EXPENSES (-)", cash.expenses],
    ["DEPOSITS (-)", cash.deposits],
    ["CYLINDER & ACCESSORIES PURCHASES", cash.purchases],
    ["CHARCOAL PURCHASES (-)", cash.charcoal],
  ];
  const s = line;
  const L = wi.getColumn(cols).letter;
  for (const [label, v] of lines) {
    const row = wi.getRow(line++);
    wi.mergeCells(row.number, 1, row.number, cols - 1);
    row.getCell(1).value = label;
    row.getCell(1).alignment = { horizontal: "center" };
    row.getCell(cols).value = v;
    row.getCell(cols).numFmt = PESO;
    boxRow(row, cols);
  }
  const totalRow = wi.getRow(line++);
  wi.mergeCells(totalRow.number, 1, totalRow.number, cols - 1);
  totalRow.getCell(1).value = "TOTAL";
  totalRow.getCell(cols).value = {
    formula: `${L}${s}+${L}${s + 1}+${L}${s + 2}+${L}${s + 3}-${L}${s + 4}-${L}${s + 5}-${L}${s + 6}-${L}${s + 7}`,
    result: cash.total,
  };
  totalRow.getCell(cols).numFmt = PESO;
  boxRow(totalRow, cols);
  totalRow.getCell(1).font = { bold: true };
  totalRow.getCell(cols).font = { bold: true };

  return wb.xlsx.writeBuffer();
}
