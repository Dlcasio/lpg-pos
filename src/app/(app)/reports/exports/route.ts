import { requireRole } from "@/lib/auth/session";
// resolveSelection is the real function in reports.ts (parseRange never existed).
import { getReport, resolveSelection } from "@/lib/reports";
import { buildWorkbook } from "@/lib/report-xlsx";

// No `runtime` or `dynamic` exports: they're not allowed with cacheComponents.
// Route handlers run on Node.js and are dynamic by default.

// Shown in the title banner of the Excel file. Change to your store's name.
const BUSINESS_NAME = "Your Store Name";

export async function GET(req: Request) {
  await requireRole(["owner"]);

  const params = new URL(req.url).searchParams;

  // Reads ?range=7d, or custom ?from=YYYY-MM-DD&to=YYYY-MM-DD.
  // Invalid values fall back to the default preset ("30d").
  const selection = resolveSelection({
    range: params.get("range"),
    from: params.get("from"),
    to: params.get("to"),
  });

  // getReport takes the whole Selection object, not a string.
  const report = await getReport(selection);
  const buffer = await buildWorkbook(report, BUSINESS_NAME);

  // `range` used to be a string, but now it's an object, so the filename
  // uses the actual dates. This also works for custom ranges.
  const filename = `sales-report-${report.startKey}_to_${report.endKey}.xlsx`;

  return new Response(new Uint8Array(buffer as ArrayBuffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}