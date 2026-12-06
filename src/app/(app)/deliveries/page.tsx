import { requireRole } from "@/lib/auth/session";
import { PlaceholderPage } from "@/components/layout/placeholder-page";
import { streamed } from "@/components/streamed";

export default streamed(async function DeliveriesPage() {
  await requireRole(["owner", "cashier", "rider"]);
  return (
    <PlaceholderPage
      title="Deliveries"
      description="Assign riders and track every delivery."
      phase="Phase 5"
    />
  );
});