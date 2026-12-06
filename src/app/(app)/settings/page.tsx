import { requireRole } from "@/lib/auth/session";
import { PlaceholderPage } from "@/components/layout/placeholder-page";
import { streamed } from "@/components/streamed";

export default streamed(async function SettingsPage() {
  await requireRole(["owner"]);
  return (
    <PlaceholderPage
      title="Settings"
      description="Store name, address, and contact details."
      phase="task P1-10"
    />
  );
});