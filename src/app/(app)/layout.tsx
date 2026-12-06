import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/app-shell";
import { StatusScreen } from "@/components/layout/status-screen";
import { signOut } from "@/app/login/actions";

// Reads cookies, so it lives inside <Suspense> (Cache Components).
async function AuthShell({ children }: { children: ReactNode }) {
  const ctx = await getSessionContext();

  if (ctx.status === "signed_out") redirect("/login");
  if (ctx.status !== "ok") return <StatusScreen status={ctx.status} />;

  return (
    <AppShell
      role={ctx.profile.role}
      fullName={ctx.profile.fullName?.trim() || ctx.email || "Account"}
      storeName={ctx.storeName}
      signOutAction={signOut}
    >
      {children}
    </AppShell>
  );
}

function ShellSkeleton() {
  return (
    <div className="min-h-svh bg-neutral-50">
      <div className="hidden fixed inset-y-0 left-0 w-60 border-r border-neutral-200 bg-white md:block" />
      <div className="md:pl-60">
        <div className="h-14 border-b border-neutral-200 bg-white" />
        <div className="space-y-4 p-4 md:p-8">
          <div className="h-8 w-48 animate-pulse rounded-lg bg-neutral-200" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((n) => (
              <div key={n} className="h-32 animate-pulse rounded-2xl bg-neutral-200" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AuthShell>{children}</AuthShell>
    </Suspense>
  );
}
