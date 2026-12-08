import {
  FileText,
  HandCoins,
  LayoutDashboard,
  Package,
  Settings,
  ShoppingCart,
  Truck,
  Users,
  UsersRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { AppRole } from "@/lib/auth/routes";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  roles: readonly AppRole[];
};

// Hiding a link is only for convenience. Each page also calls
// requireRole(), and the database enforces access with RLS.
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["owner", "cashier"] },
  { href: "/sales", label: "Sales", icon: ShoppingCart, roles: ["owner", "cashier"] },
  { href: "/inventory", label: "Inventory", icon: Package, roles: ["owner", "cashier"] },
  { href: "/customers", label: "Customers", icon: Users, roles: ["owner", "cashier"] },
  { href: "/utang", label: "Utang", icon: HandCoins, roles: ["owner", "cashier"] },
  { href: "/deliveries", label: "Deliveries", icon: Truck, roles: ["owner", "cashier", "rider"] },
  { href: "/Expenses", label: "Expenses", icon: Wallet, roles: ["owner"] },
  { href: "/reports", label: "Reports", icon: FileText, roles: ["owner"] },
  { href: "/team", label: "Team", icon: UsersRound, roles: ["owner"] },
  { href: "/settings", label: "Settings", icon: Settings, roles: ["owner"] },
];