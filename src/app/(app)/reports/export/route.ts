import { requireRole } from "@/lib/auth/session";
import { getReport, resolveSelection } from "@/lib/reports";
import { buildWorkbook } from "@/lib/report-xlsx";
import { BUSINESS_NAME } from "@/lib/report-config";


export async function GET(req: Request) {
  await requireRole(["owner"]);

  const sp = new URL(req.url).searchParams;
  const sel = resolveSelection({
    range: sp.get("range"),
    from: sp.get("from"),
    to: sp.get("to"),
  });
  const report = await getReport(sel);
  const buffer = await buildWorkbook(report, BUSINESS_NAME);

  const name =
    sel.from === sel.to ? `sales-report-${sel.from}` : `sales-report-${sel.from}_to_${sel.to}`;

  return new Response(new Uint8Array(buffer as ArrayBuffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
