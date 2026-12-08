import { requireRole } from "@/lib/auth/session";
import { resolveSelection } from "@/lib/reports";
import { getDailyReport } from "@/lib/daily-sheet";
import { buildDailyWorkbook } from "@/lib/daily-xlsx";
import { BUSINESS_NAME } from "@/lib/report-config";

export async function GET(req: Request) {
  await requireRole(["owner"]);

  const day = resolveSelection({
    range: "today",
    from: new URL(req.url).searchParams.get("date"),
  }).from;

  const report = await getDailyReport(day);
  const buffer = await buildDailyWorkbook(report, BUSINESS_NAME);

  return new Response(new Uint8Array(buffer as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="daily-report-${day}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
