import { reportTable, type DailyReport } from "@/lib/daily-report";

const money = new Intl.NumberFormat("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function ReportTable({ report }: { report: DailyReport }) {
  const { header, body, total } = reportTable(report);
  const first = report.sizes.length + 3; // first money column
  const cell = (v: string | number, i: number) =>
    typeof v === "number" && i >= first && i < first + 5 ? money.format(v) : v;
  const td = "border border-current/30 px-1.5 py-1 whitespace-nowrap";

  return (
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
  );
}
