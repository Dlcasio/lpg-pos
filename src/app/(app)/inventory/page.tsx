import { Suspense } from "react";
import { requireRole } from "@/lib/auth/session";
import { PlaceholderPage } from "@/components/layout/placeholder-page";
import Loading from "../loading";

export default function InventoryPage() {
  return (
    <Suspense fallback={<Loading />}>
      <InventoryContent />
    </Suspense>
  );
}

async function InventoryContent() {
  await requireRole(["owner", "cashier"]);
  return (
    <PlaceholderPage
      title="Inventory"
      description="Track full and empty cylinders per product."
      phase="Phase 2"
    />
  );
}