import { Suspense } from "react";
import { requireRole } from "@/lib/auth/session";
import { body, display } from "@/lib/fonts";
import { DeliveryDashboard, DeliveryDashboardSkeleton } from "./[id]/delivery-dashboard";

export const instant = false;

export default function DeliveriesPage() {
  return (
    <div className={`${body.variable} ${display.variable} ${body.className} w-full`}>
      <Suspense fallback={<DeliveryDashboardSkeleton />}>
        <DashboardGate />
      </Suspense>
    </div>
  );
}

async function DashboardGate() {
  await requireRole(["owner", "cashier"]);
  return <DeliveryDashboard />;
}