import { Suspense } from "react";
import { requireRole } from "@/lib/auth/session";
import { ReportTable } from "@/components/sales/report-table";
import { getDailyReport, reportDate } from "@/lib/daily-report";
import { PrintNow } from "./print-now";
export const instant = false;
type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function PrintDailyReport({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-white p-4 text-black">Loading…</main>}>
      <PrintContent searchParams={searchParams} />
    </Suspense>
  );
}

async function PrintContent({ searchParams }: { searchParams: SearchParams }) {
  await requireRole(["owner", "cashier"]);
  const report = await getDailyReport(reportDate((await searchParams).date));

  return (
    <main className="min-h-screen bg-white p-4 text-black">
      <style>{`@page { size: A4 landscape; margin: 8mm; }`}</style>
      <header className="mb-3 text-center">
        <p className="font-bold">AJR LPG TRADING</p>
        <p>DAILY TRANSACTION RECORD</p>
        <p>DATE: {report.date}</p>
      </header>
      <ReportTable report={report} />
      <div className="mt-3">
        <PrintNow />
      </div>
    </main>
  );
}