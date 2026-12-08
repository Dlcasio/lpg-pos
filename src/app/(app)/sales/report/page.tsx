import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { streamed } from "@/components/streamed";
import { SalesShell } from "@/components/sales/sales-shell";
import { ReportTable } from "@/components/sales/report-table";
import { getDailyReport, reportDate } from "@/lib/daily-report";

const BTN =
  "inline-flex h-10 items-center rounded-xl border border-neutral-700 px-4 text-sm font-medium text-neutral-200 hover:bg-neutral-800";

export default streamed(async function DailyReportPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requireRole(["owner", "cashier"]);
  const date = reportDate((await searchParams).date);
  const report = await getDailyReport(date);

  return (
    <SalesShell>
      <div className="mx-auto w-full max-w-7xl pb-4">
        <Link href="/sales" className="text-sm text-neutral-400 hover:text-white">← Sales</Link>
        <h1 className="mt-3 text-2xl font-semibold text-white">Daily transaction record</h1>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <form className="flex gap-2">
            <input type="date" name="date" defaultValue={date} aria-label="Report date"
              className="h-10 rounded-xl border border-neutral-800 bg-neutral-900 px-3 text-sm text-neutral-100 [color-scheme:dark]" />
            <button className={BTN}>View</button>
          </form>
          <a href={`/print/daily-report?date=${date}`} target="_blank" className={BTN}>Print / PDF</a>
          <a href={`/sales/report/export?date=${date}`} className={BTN}>Download Excel</a>
        </div>

        <div className="mt-4 overflow-x-auto rounded-2xl border border-neutral-800 bg-neutral-900/60 p-3 text-neutral-200">
          {report.rows.length === 0 ? (
            <p className="py-10 text-center text-sm text-neutral-500">No transactions on this date.</p>
          ) : (
            <ReportTable report={report} />
          )}
        </div>
      </div>
    </SalesShell>
  );
});
