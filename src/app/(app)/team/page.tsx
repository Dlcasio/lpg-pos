import { requireRole } from "@/lib/auth/session";
import { PlaceholderPage } from "@/components/layout/placeholder-page";
import { streamed } from "@/components/streamed";

export default streamed(async function TeamPage() {
  await requireRole(["owner"]);
  return (
    <PlaceholderPage
      title="Team"
      description="Manage staff roles and access."
      phase="task P1-09"
    />
  );
});