import { RECEIPT } from "@/lib/receipt-config";
import { SALE_TYPE_LABEL } from "@/lib/sales";
import type { SaleFull } from "@/lib/sales-data";
import { formatDateTime, peso2, saleNo } from "@/lib/format";

const SMALL = RECEIPT.paperMm === 58;
const WIDTH = SMALL ? 48 : 72; // printable width in mm
const FS = SMALL ? 11 : 12;

const CSS = `
.rcpt-page{min-height:100vh;background:#f3f4f6;padding:24px 12px;display:flex;justify-content:center;align-items:flex-start}
.rcpt{width:${WIDTH}mm;max-width:100%;background:#fff;color:#000;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,"Courier New",monospace;font-size:${FS}px;line-height:1.35;padding:14px 10px;box-sizing:content-box;box-shadow:0 1px 3px rgba(0,0,0,.15);border-radius:6px}
.rcpt h1{font-size:${FS + 3}px;font-weight:700;text-align:center;margin:0 0 2px;letter-spacing:.03em}
.rcpt .c{text-align:center}
.rcpt .row{display:flex;justify-content:space-between;gap:8px}
.rcpt .row>span:last-child{text-align:right;white-space:nowrap}
.rcpt .hr{border-top:1px dashed #000;margin:7px 0}
.rcpt .b{font-weight:700}
.rcpt .sm{font-size:${FS - 1}px}
.rcpt .item{margin:5px 0}
.rcpt .total{font-size:${FS + 3}px;font-weight:700}
@media print{
  @page{margin:0}
  html,body{margin:0!important;padding:0!important;background:#fff!important}
  .rcpt-page{display:block;min-height:0;padding:0;background:#fff}
  .rcpt{margin:0 auto;padding:3mm 0;box-shadow:none;border-radius:0}
}
`;

export function Receipt({ sale }: { sale: SaleFull }) {
  const other = sale.payments.filter((p) => p.method !== "cash");
  const cash = Number(sale.amount_tendered);
  const credit = Number(sale.credit_amount);
  // Older sales have no payment records; their method is on the sale itself.
  const cashLabel = sale.payments.length === 0 && sale.payment_method === "gcash" ? "GCash" : "Cash";
  const borrowed = sale.tank_loans.filter((t) => t.quantity > 0);

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="rcpt">
        <h1>{RECEIPT.storeName}</h1>
        {RECEIPT.address && <div className="c sm">{RECEIPT.address}</div>}
        {RECEIPT.phone && <div className="c sm">Tel: {RECEIPT.phone}</div>}
        {RECEIPT.email && <div className="c sm">{RECEIPT.email}</div>}

        <div className="hr" />
        <div className="row"><span>Receipt</span><span className="b">{saleNo(sale.sale_no)}</span></div>
        <div className="row"><span>Date</span><span>{formatDateTime(sale.created_at)}</span></div>
        {sale.cashier_name && (
          <div className="row"><span>Cashier</span><span>{sale.cashier_name}</span></div>
        )}
        {sale.customers && (
          <div className="row"><span>Customer</span><span>{sale.customers.name}</span></div>
        )}
        <div className="hr" />

        {sale.sale_items.map((it) => {
          const dep = Number(it.deposit_amount);
          return (
            <div className="item" key={it.id}>
              <div className="b">{it.product_name}</div>
              <div className="row">
                <span>{it.quantity} x {peso2.format(Number(it.unit_price) + dep)}</span>
                <span>{peso2.format(Number(it.line_total))}</span>
              </div>
              <div className="sm">
                {SALE_TYPE_LABEL[it.sale_type]}
                {dep > 0 ? ` (incl. ${peso2.format(dep)} deposit)` : ""}
              </div>
            </div>
          );
        })}

        <div className="hr" />
        <div className="row total"><span>TOTAL</span><span>{peso2.format(Number(sale.total))}</span></div>
        {other.map((p) => (
          <div key={p.id}>
            <div className="row">
              <span>{p.method === "gcash" ? "GCash" : "Cheque"}</span>
              <span>{peso2.format(Number(p.amount))}</span>
            </div>
            {p.method === "gcash" && p.reference && <div className="sm">Ref: {p.reference}</div>}
            {p.method === "cheque" && (
              <div className="sm">
                {p.bank} #{p.cheque_no}
                {p.cheque_status === "bounced" ? " (BOUNCED)" : ""}
              </div>
            )}
          </div>
        ))}
        {cash > 0 && (
          <>
            <div className="row"><span>{cashLabel}</span><span>{peso2.format(cash)}</span></div>
            <div className="row"><span>Change</span><span>{peso2.format(Number(sale.change_given))}</span></div>
          </>
        )}
        {credit > 0 && (
          <div className="row b"><span>UTANG (A/R)</span><span>{peso2.format(credit)}</span></div>
        )}

        {borrowed.length > 0 && (
          <>
            <div className="hr" />
            {borrowed.map((t) => (
              <div className="row" key={t.id}>
                <span>Borrowed tank {Number(t.size_kg)}kg</span>
                <span>x {t.quantity}</span>
              </div>
            ))}
          </>
        )}

        {(credit > 0 || borrowed.length > 0) && (
          <div className="sm" style={{ marginTop: 22 }}>
            <div style={{ borderTop: "1px solid #000" }} className="c">Customer signature</div>
          </div>
        )}

        {sale.note && (
          <>
            <div className="hr" />
            <div className="sm">Note: {sale.note}</div>
          </>
        )}

        <div className="hr" />
        <div className="c sm">{RECEIPT.footer}</div>
      </div>
    </>
  );
}
