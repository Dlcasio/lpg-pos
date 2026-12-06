import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { getSale } from "@/lib/sales-data";
import { Receipt } from "@/components/receipt/receipt";
import { AutoPrint } from "@/app/receipt/[id]/auto-print";

export default function ReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <ReceiptContent params={params} />
    </Suspense>
  );
}

async function ReceiptContent({ params }: { params: Promise<{ id: string }> }) {
  await requireRole(["owner", "cashier"]);
  const { id } = await params;
  const sale = await getSale(id);
  if (!sale) notFound();

  return (
    <main className="rcpt-page">
      <Receipt sale={sale} />
      <AutoPrint />
    </main>
  );
}