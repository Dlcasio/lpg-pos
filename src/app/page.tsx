import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth/session";
import { homePathForRole } from "@/lib/auth/routes";

async function Redirector() {
  const ctx = await getSessionContext();
  if (ctx.status === "signed_out") redirect("/login");
  redirect(homePathForRole(ctx.status === "ok" ? ctx.profile.role : null));
  return null;
}

export default function Home() {
  return (
    <Suspense fallback={null}>
      <Redirector />
    </Suspense>
  );
}