import { MONEY, reportTable, type DailyReport } from "@/lib/daily-report";

const money = new Intl.NumberFormat("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function ReportTable({ report }: { report: DailyReport }) {
  const { header, body, total } = reportTable(report);
  const first = report.sizes.length + 3; // first money column
  const cell = (v: string | number, i: number) =>
    typeof v === "number" && i >= first && i < first + MONEY.length ? money.format(v) : v;
  const td = "border border-current/30 px-1.5 py-1 whitespace-nowrap";
  const showSummary = report.refundTotal > 0 || report.depositKept > 0;

  return (
    <>
      <table className="w-full border-collapse text-xs tabular-nums">
        <thead>
          <tr>
            {header.map((h) => (
              <th key={h} className={`${td} text-left font-semibold`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((r, n) => (
            <tr key={report.rows[n].key}>
              {r.map((v, i) => (
                <td key={i} className={td}>{cell(v, i)}</td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-bold">
            {total.map((v, i) => (
              <td key={i} className={td}>{cell(v, i)}</td>
            ))}
          </tr>
        </tfoot>
      </table>

      {showSummary ? (
        <dl className="mt-3 w-full max-w-sm space-y-0.5 text-xs tabular-nums">
          <div className="flex justify-between gap-6">
            <dt>Cash received</dt>
            <dd>{money.format(report.totals.cash)}</dd>
          </div>
          <div className="flex justify-between gap-6">
            <dt>Deposit refunds paid out</dt>
            <dd>− {money.format(report.refundTotal)}</dd>
          </div>
          <div className="flex justify-between gap-6 border-t border-current/30 pt-0.5 font-bold">
            <dt>Net cash</dt>
            <dd>{money.format(report.netCash)}</dd>
          </div>
          <div className="flex justify-between gap-6 pt-1">
            <dt>Deposits kept (not refunded)</dt>
            <dd>{money.format(report.depositKept)}</dd>
          </div>
        </dl>
      ) : null}
    </>
  );
}