import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Plus } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { streamed } from "@/components/streamed";
import { Receipt } from "@/components/receipt/receipt";
import { PrintButton } from "@/app/(app)/sales/[id]/print-button";
import { getSale } from "@/lib/sales-data";

export default streamed(async function SaleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(["owner", "cashier"]);
  const { id } = await params;
  const sale = await getSale(id);
  if (!sale) notFound();

  return (
    <div className="mx-auto max-w-md pb-10">
      <div className="gp-fade-up flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/sales"
          className="inline-flex items-center gap-1 text-sm text-neutral-500 transition hover:text-neutral-800"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Sales
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href={`/receipt/${sale.id}`}
            target="_blank"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50"
          >
            <ExternalLink className="size-4" aria-hidden="true" />
            Open
          </Link>
          <PrintButton saleId={sale.id} />
        </div>
      </div>

      <div
        className="gp-fade-up mt-4 flex justify-center rounded-2xl bg-neutral-100 p-6"
        style={{ "--d": "80ms" } as React.CSSProperties}
      >
        <Receipt sale={sale} />
      </div>

      <Link
        href="/sales/new"
        className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-neutral-700 transition hover:bg-neutral-50"
      >
        <Plus className="size-4" aria-hidden="true" />
        New sale
      </Link>
    </div>
  );
});