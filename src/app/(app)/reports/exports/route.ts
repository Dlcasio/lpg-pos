import { requireRole } from "@/lib/auth/session";
import { getReport, parseRange } from "@/lib/reports";
import { buildWorkbook } from "@/lib/report-xlsx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Shown in the title banner of the Excel file. Change to your store's name.
const BUSINESS_NAME = "Your Store Name";

export async function GET(req: Request) {
  await requireRole(["owner"]);

  const range = parseRange(new URL(req.url).searchParams.get("range"));
  const report = await getReport(range);
  const buffer = await buildWorkbook(report, BUSINESS_NAME);

  return new Response(new Uint8Array(buffer as ArrayBuffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="sales-report-${range}-${report.endKey}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}