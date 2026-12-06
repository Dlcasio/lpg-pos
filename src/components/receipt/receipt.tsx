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
        <div className="row"><span>Cash</span><span>{peso2.format(Number(sale.amount_tendered))}</span></div>
        <div className="row"><span>Change</span><span>{peso2.format(Number(sale.change_given))}</span></div>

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