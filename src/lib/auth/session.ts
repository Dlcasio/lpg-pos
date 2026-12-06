import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "./routes";

export type SessionProfile = {
  id: string;
  fullName: string | null;
  role: AppRole;
  storeId: string;
};

export type SessionContext =
  | { status: "signed_out" }
  | { status: "no_profile" | "disabled" | "no_store" }
  | {
      status: "ok";
      email: string | null;
      profile: SessionProfile;
      storeName: string;
    };

/**
 * One lookup per request (React cache). Identity comes from getUser(),
 * which validates the token with Supabase. Role and store come from the
 * database, never from the browser.
 */
export const getSessionContext = cache(
  async (): Promise<SessionContext> => {
    // Wait for a real request before reading cookies or the clock
    // (required by Cache Components in Next.js 16).
    await connection();

    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { status: "signed_out" };

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, full_name, role, is_active, store_id")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile) return { status: "no_profile" };
    if (!profile.is_active) return { status: "disabled" };
    if (!profile.store_id) return { status: "no_store" };

    const { data: store } = await supabase
      .from("stores")
      .select("name")
      .eq("id", profile.store_id)
      .maybeSingle();

    return {
      status: "ok",
      email: user.email ?? null,
      profile: {
        id: profile.id,
        fullName: profile.full_name,
        role: profile.role as AppRole,
        storeId: profile.store_id,
      },
      storeName: store?.name ?? "Your store",
    };
  },
);

/** Call at the top of every protected page. Redirects if not allowed. */
export async function requireRole(allowed: readonly AppRole[]) {
  const ctx = await getSessionContext();

  if (ctx.status === "signed_out") redirect("/login");
  if (ctx.status !== "ok") redirect("/no-access");
  if (!allowed.includes(ctx.profile.role)) redirect("/no-access");

  return ctx;
}