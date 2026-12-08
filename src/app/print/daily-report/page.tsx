import { requireRole } from "@/lib/auth/session";
import { ReportTable } from "@/components/sales/report-table";
import { getDailyReport, reportDate } from "@/lib/daily-report";
import { PrintNow } from "./print-now";

export default async function PrintDailyReport({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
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
      <div className="mt-3"><PrintNow /></div>
    </main>
  );
}
