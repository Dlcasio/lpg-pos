import { requireRole } from "@/lib/auth/session";
import { PlaceholderPage } from "@/components/layout/placeholder-page";
import { streamed } from "@/components/streamed";

export default streamed(async function CustomersPage() {
  await requireRole(["owner", "cashier"]);
  return (
    <PlaceholderPage
      title="Customers"
      description="Customer list, credit balances, and deposits."
      phase="Phase 4"
    />
  );
});