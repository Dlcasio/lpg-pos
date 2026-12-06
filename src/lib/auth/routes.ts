export type AppRole = "owner" | "cashier" | "rider";

/** Where each role lands after signing in. */
export function homePathForRole(role?: string | null): string {
  return role === "rider" ? "/deliveries" : "/dashboard";
}