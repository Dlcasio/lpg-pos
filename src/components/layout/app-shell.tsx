"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Ellipsis, Flame, LogOut, User, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AppRole } from "@/lib/auth/routes";
import { NAV_ITEMS } from "./nav-items";

const ROLE_LABEL: Record<AppRole, string> = {
  owner: "Owner",
  cashier: "Cashier",
  rider: "Rider",
};

type AppShellProps = {
  role: AppRole;
  fullName: string;
  storeName: string;
  signOutAction: () => Promise<void>;
  children: ReactNode;
};

export function AppShell({
  role,
  fullName,
  storeName,
  signOutAction,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const items = NAV_ITEMS.filter((item) => item.roles.includes(role));
  const needsMore = items.length > 5;
  const primary = needsMore ? items.slice(0, 4) : items;
  const overflow = needsMore ? items.slice(4) : [];

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");
  const initial = (fullName.trim()[0] ?? "?").toUpperCase();

  return (
    <div className="min-h-svh bg-neutral-50 text-neutral-900">
      {/* Sidebar (tablet / desktop) */}
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-neutral-200 bg-white md:flex">
        <div className="flex h-14 items-center gap-3 px-5">
          <div className="flex size-8 items-center justify-center rounded-lg bg-orange-600 text-white">
            <Flame className="size-4" aria-hidden="true" />
          </div>
          <span className="text-base font-semibold tracking-tight">GasPoint</span>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Main">
          {items.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                  active
                    ? "bg-orange-50 text-orange-700"
                    : "text-neutral-600 hover:bg-neutral-100",
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="md:pl-60">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-neutral-200 bg-white/90 px-4 backdrop-blur md:px-8">
          <div className="flex items-center gap-2 md:hidden">
            <div className="flex size-7 items-center justify-center rounded-lg bg-orange-600 text-white">
              <Flame className="size-4" aria-hidden="true" />
            </div>
          </div>
          <p className="truncate text-sm font-medium text-neutral-700">
            {storeName}
          </p>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Notifications"
              className="flex size-11 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100"
            >
              <Bell className="size-5" aria-hidden="true" />
            </button>

            <div className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="Account menu"
                onClick={() => setMenuOpen((open) => !open)}
                className="flex size-10 items-center justify-center rounded-full bg-orange-100 text-sm font-semibold text-orange-700"
              >
                {initial}
              </button>

              {menuOpen ? (
                <>
                  <button
                    type="button"
                    aria-label="Close menu"
                    className="fixed inset-0 z-40 cursor-default"
                    onClick={() => setMenuOpen(false)}
                  />
                  <div
                    role="menu"
                    className="absolute right-0 z-50 mt-2 w-56 rounded-xl border border-neutral-200 bg-white p-2"
                  >
                    <div className="px-3 py-2">
                      <p className="truncate text-sm font-medium">{fullName}</p>
                      <p className="text-xs text-neutral-500">
                        {ROLE_LABEL[role]}
                      </p>
                    </div>
                    <Link
                      href="/account"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex h-11 w-full items-center gap-2 rounded-lg px-3 text-sm text-neutral-700 hover:bg-neutral-100"
                    >
                      <User className="size-4" aria-hidden="true" />
                      Account settings
                    </Link>
                    <form action={signOutAction}>
                      <button
                        type="submit"
                        role="menuitem"
                        className="flex h-11 w-full items-center gap-2 rounded-lg px-3 text-sm text-neutral-700 hover:bg-neutral-100"
                      >
                        <LogOut className="size-4" aria-hidden="true" />
                        Sign out
                      </button>
                    </form>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </header>

        <main className="px-4 py-6 pb-28 md:px-8 md:pb-10">{children}</main>
      </div>

      {/* Bottom tab bar (mobile) */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="flex">
          {primary.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium",
                  active ? "text-orange-600" : "text-neutral-500",
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
          {needsMore ? (
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className="flex h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-neutral-500"
            >
              <Ellipsis className="size-5" aria-hidden="true" />
              More
            </button>
          ) : null}
        </div>
      </nav>

      {/* "More" sheet (mobile) */}
      {moreOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-black/30"
            onClick={() => setMoreOpen(false)}
          />
          <div className="absolute inset-x-0 bottom-0 rounded-t-2xl border-t border-neutral-200 bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-medium">More</p>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setMoreOpen(false)}
                className="flex size-11 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {overflow.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "flex h-20 flex-col items-center justify-center gap-2 rounded-xl border text-xs font-medium",
                      active
                        ? "border-orange-200 bg-orange-50 text-orange-700"
                        : "border-neutral-200 text-neutral-600",
                    )}
                  >
                    <Icon className="size-5" aria-hidden="true" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
