import { requireRole } from "@/lib/auth/session";
import { PlaceholderPage } from "@/components/layout/placeholder-page";
import { streamed } from "@/components/streamed";

export default streamed(async function PayrollPage() {
  await requireRole(["owner"]);
  return (
    <PlaceholderPage
      title="Payroll"
      description="Monthly salaries, advances, and payslips."
      phase="Phase 6"
    />
  );
});