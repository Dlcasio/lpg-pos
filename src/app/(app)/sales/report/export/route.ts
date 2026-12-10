import ExcelJS from "exceljs";
import { requireRole } from "@/lib/auth/session";
import { getDailyReport, reportDate, reportTable } from "@/lib/daily-report";

export async function GET(request: Request) {
  await requireRole(["owner", "cashier"]);
  const date = reportDate(new URL(request.url).searchParams.get("date"));
  const report = await getDailyReport(date);
  const { header, body, total } = reportTable(report);

  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet("Daily record", {
    pageSetup: { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  sheet.addRows([["AJR LPG TRADING"], ["DAILY TRANSACTION RECORD"], [`DATE: ${date}`], []]);
  const head = sheet.addRow(header);
  const rows = [head, ...sheet.addRows(body), sheet.addRow(total)];

  for (const row of rows) {
    for (let c = 1; c <= header.length; c++) {
      const cell = row.getCell(c);
      cell.border = { top: { style: "thin" }, bottom: { style: "thin" }, left: { style: "thin" }, right: { style: "thin" } };
      if (typeof cell.value === "number" && c > report.sizes.length + 3) cell.numFmt = "#,##0.00";
    }
  }
  head.font = { bold: true };
  rows[rows.length - 1].font = { bold: true };
  header.forEach((h, i) => {
    sheet.getColumn(i + 1).width = i === 0 ? 28 : Math.max(10, h.length + 2);
  });

  if (report.refundTotal > 0 || report.depositKept > 0) {
    sheet.addRow([]);
    const summary = [
      sheet.addRow(["Cash received", report.totals.cash]),
      sheet.addRow(["Deposit refunds paid out", -report.refundTotal]),
      sheet.addRow(["Net cash", report.netCash]),
      sheet.addRow(["Deposits kept (not refunded)", report.depositKept]),
    ];
    for (const r of summary) r.getCell(2).numFmt = "#,##0.00";
    summary[2].font = { bold: true };
  }

  return new Response(new Uint8Array(await book.xlsx.writeBuffer()), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="daily-record-${date}.xlsx"`,
    },
  });
}