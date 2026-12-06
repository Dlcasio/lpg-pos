import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth/session";
import { homePathForRole } from "@/lib/auth/routes";
async function Redirector() {
  const ctx = await getSession();
  if (ctx) redirect("/dashboard");
  redirect("/login");
  return null;
}

export default function Home() {
  return (
    <Suspense fallback={null}>
      <Redirector />
    </Suspense>
  );
}
