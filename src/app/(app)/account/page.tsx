import { requireRole } from "@/lib/auth/session";
import { AccountForms } from "./account-forms";

const ROLE_LABEL = { owner: "Owner", cashier: "Cashier", rider: "Rider" } as const;

export default async function AccountPage() {
  // Every role can manage their own account.
  const ctx = await requireRole(["owner", "cashier", "rider"]);

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-semibold tracking-tight">Account</h1>
      <p className="mt-1 text-sm text-neutral-500">
        {ROLE_LABEL[ctx.profile.role]} at {ctx.storeName}
      </p>

      <div className="mt-8">
        <AccountForms
          fullName={ctx.profile.fullName ?? ""}
          email={ctx.email ?? ""}
        />
      </div>
    </div>
  );
}
