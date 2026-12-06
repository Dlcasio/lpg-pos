import { requireRole } from "@/lib/auth/session";
import { PlaceholderPage } from "@/components/layout/placeholder-page";
import { streamed } from "@/components/streamed";

export default streamed(async function ReportsPage() {
  await requireRole(["owner"]);
  return (
    <PlaceholderPage
      title="Reports"
      description="Sales, expenses, and exports."
      phase="Phase 7"
    />
  );
});