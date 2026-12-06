# GasPoint: Pryce Gas Store Management System

> Project scope and build plan. Keep this file at the repo root and reference it in Cursor with `@scope.md`.

---

## 1. Overview

A modern, minimalist web app that runs a cooking gas (LPG) retail store: sales, inventory of full/empty cylinders, customers and credit, deliveries with notifications, employee payroll, and a dashboard.

- **First customer:** one store (Pryce Gas).
- **Later:** sold to other gas stores, so the system is **multi-tenant from day one** (`store_id` on every business table).
- **Users:** owner, cashier, rider. Staff use phone and tablet/desktop equally.

## 2. Goals and non-goals

**Goals**
- A sale recorded in under 10 seconds.
- A delivery assigned in 2 taps.
- The owner can see how the store is doing from one screen.
- Clean, minimalist, easy-to-learn UI.

**Non-goals for the MVP**
- Online ordering by customers, multi-branch management, subscription billing, accounting integrations, native mobile apps.

## 3. Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js (App Router) + TypeScript |
| UI | Tailwind CSS + shadcn/ui + lucide-react |
| Backend / DB | Supabase (Postgres, Auth, Realtime, Row Level Security) |
| Auth in Next.js | `@supabase/ssr` with middleware for session refresh |
| Data changes | Server Actions (simple forms) and Route Handlers (webhooks, SMS) |
| Validation | Zod |
| Hosting | Vercel |
| PWA | `app/manifest.ts` for installability in Phase 1; service worker (e.g. Serwist) added in the delivery phase for push |
| Notifications | In-app/push first, then SMS provider, Telegram/Messenger bot later |

## 4. Roles and access

| Area | Owner | Cashier | Rider |
|---|---|---|---|
| Dashboard | yes | yes | no |
| Sales / POS | yes | yes | no |
| Inventory | yes | yes (view and adjust) | no |
| Customers | yes | yes | no |
| Deliveries | yes | yes | yes (own assigned only) |
| Payroll | yes | no | no |
| Reports | yes | no | no |
| Team and Settings | yes | no | no |

Enforce access in **both** places: route guards in the app and Row Level Security in the database.

## 5. Domain rules (the LPG-specific logic)

1. **Products** are brand + size (2.7kg, 5kg, 11kg, 22kg, 50kg).
2. **Inventory** tracks **full** and **empty** counts per product, not a single stock number.
3. **Two sale types for cylinders:**
   - **Exchange:** the customer returns an empty cylinder and receives a full one. Full count goes down, empty count goes up. Price is the refill price.
   - **New with deposit:** the customer buys a new cylinder and pays a deposit. Full count goes down, and a **deposit record** is created for the customer.
4. **Deposit ledger:** tracks which customer holds which cylinder and the deposit paid. A later return refunds or credits the deposit.
5. **Supplier refills:** the store sends empties to the supplier and receives full ones. Empty count goes down, full count goes up.
6. **Payments:** cash, GCash/Maya, or credit (utang). Credit creates a customer balance.
7. **Delivery orders** are sales with a delivery attached. Cash may be collected on delivery.
8. **Payroll:** employees are paid a **monthly salary**, with attendance-based deductions, cash advances, and statutory deductions.

## 6. Data model (summary)

All business tables include `store_id`, `created_at`, and `updated_at`.

- `stores`: name, address, phone
- `profiles`: linked to auth user; store_id, full_name, phone, role, is_active
- `products`: brand, size_kg, refill_price, new_price, deposit_amount, reorder_level
- `inventory`: product_id, full_count, empty_count
- `stock_movements`: product_id, type (sale_exchange, sale_new, supplier_refill, adjustment, return), qty_full_delta, qty_empty_delta, reference_id, created_by
- `customers`: name, phone, address, notes
- `cylinder_deposits`: customer_id, product_id, qty, amount, status (held, returned), created_at, returned_at
- `orders`: customer_id (nullable for walk-ins), channel (walk_in, call, messenger), total, status, created_by
- `order_items`: order_id, product_id, sale_type (exchange, new), qty, unit_price
- `payments`: order_id, method (cash, gcash, maya, credit), amount, received_at
- `customer_balances` (view or table): outstanding credit per customer
- `deliveries`: order_id, rider_id, status (pending, out_for_delivery, delivered, cancelled), address, assigned_at, delivered_at, collected_amount
- `notifications`: user_id or customer phone, channel, event, payload, status, sent_at
- `employees`: profile_id (nullable), full_name, position, monthly_salary, start_date, is_active
- `attendance`: employee_id, date, status (present, absent, late, leave), notes
- `cash_advances`: employee_id, amount, date, remaining
- `payroll_runs`: month, status; `payslips`: employee_id, base, deductions, advances, net, breakdown (json)
- `expenses`: category, amount, date, notes
- `daily_closings`: date, expected_cash, counted_cash, difference, closed_by

Row Level Security: every table filtered by `store_id = current_store_id()`, with role checks on sensitive tables (payroll, expenses, reports).

## 7. Design direction (modern minimalist)

- White and soft gray surfaces, **one accent color** (orange as default, set as a CSS variable), generous spacing, rounded-xl corners, subtle borders, almost no shadows.
- Inter font, large readable type, tap targets of at least 44px.
- Tablet-first POS with big buttons; rider view is a simple mobile list.
- Layout: sidebar on tablet/desktop, bottom tab bar on mobile.
- Use design tokens (CSS variables) so dark mode can be added later.
- Every screen has loading skeletons, empty states, and friendly error messages.

## 8. Notifications plan

| Channel | Audience | When |
|---|---|---|
| In-app and push | Staff and riders | New order, rider assigned, low stock, delivery delayed |
| SMS | Customers | Order confirmed, out for delivery, delivered |
| Telegram / Messenger | Optional, later | Same events, for customers who prefer chat |

The owner can switch each event on or off to control SMS cost.

## 9. MVP roadmap (about 10 weeks at roughly 15 hours/week)

| Weeks | Phase | Scope | Done when |
|---|---|---|---|
| 1 | **P1 Foundation** | Next.js setup, design tokens, Supabase schema (stores, profiles), auth, roles, app shell, team and settings pages | Each role logs in and sees the right navigation |
| 2-3 | **P2 Inventory** | Products, full/empty counts, stock movements, adjustments, supplier refill log, low-stock alerts | A refill delivery updates counts correctly |
| 4-5 | **P3 POS and sales** | Sale screen, exchange and new-with-deposit flows, payments, receipts, daily closing | A full day of sales balances against cash |
| 6 | **P4 Customers and credit** | Customer list, order history, balances, deposit tracking, repeat order | You can see who owes what and who holds cylinders |
| 7-8 | **P5 Deliveries and notifications** | Order intake, rider assignment, status flow, rider view, realtime, push, SMS | Assigning a delivery notifies the rider and texts the customer |
| 9 | **P6 Payroll** | Employees, monthly salary, attendance, cash advances, deductions, payslips | One monthly run produces printable payslips |
| 10 | **P7 Dashboard and polish** | Dashboard, expenses, reports and export, UX cleanup | The owner runs the store from one screen |

**Milestones:** end of week 5, the store can use sales and inventory. End of week 8, deliveries work. End of week 10, MVP complete.

## 10. Build protocol for a limited Cursor free plan

The free plan has a small usage allowance with no published exact number. Plan around that.

**Rules**
1. **One task per prompt.** Never ask for a whole phase in one request.
2. **Keep context small.** Reference only the files needed (`@scope.md` for rules, one or two source files). Do not attach the whole repo.
3. **Start a new chat per task.** Long chats cost more to continue.
4. **Write the repetitive parts yourself** (copying folders, installing packages, running commands, pasting SQL). Use the AI only for logic and UI code.
5. **Run SQL in the Supabase SQL editor.** Do not ask the agent to run it.
6. **Commit after every working task** so a bad generation is easy to undo.
7. **Check usage in the Cursor dashboard** at the start of each session, and stop for the day when it runs out. Resume when it resets.
8. **Keep a small `AGENTS.md` or `.cursor/rules` file** so you do not repeat the rules in every prompt (see section 11).
9. **Use free tools alongside Cursor** for planning and bulk text, and keep Cursor for editing code in place.

## 11. Short rules file for Cursor (`AGENTS.md`)

```
Project: GasPoint (LPG store management). Full scope in scope.md.
Stack: Next.js App Router, TypeScript, Tailwind, shadcn/ui, Supabase (@supabase/ssr), Zod.
Rules:
- Multi-tenant: every business table has store_id; never query without it. RLS is the source of truth.
- Roles: owner, cashier, rider. Guard routes and rely on RLS.
- Minimalist UI: white/gray, one accent via CSS variable, rounded-xl, 44px tap targets.
- Prefer Server Components; use Server Actions for mutations; validate with Zod.
- Strict TypeScript, no any. Small files. No new dependencies without asking.
- Do only the task requested. Do not refactor unrelated files. Reply briefly.
```

## 12. Task cards by phase

Each card is one prompt in a fresh chat. Finish and commit before the next.

### P1 Foundation
- **P1-01 Project setup (do manually):** `npx create-next-app@latest` (TypeScript, Tailwind, App Router), then `npx shadcn@latest init`, install `@supabase/ssr @supabase/supabase-js zod lucide-react`.
- **P1-02 Design tokens:** set up Inter, CSS variables (accent, background, border, radius), and base shadcn components (button, input, card, dialog, sheet, dropdown, badge, sonner, skeleton).
- **P1-03 Database (paste into the Supabase SQL editor):** enum `app_role`; tables `stores`, `profiles`; signup trigger creating a profile; helper functions `current_store_id()` and `current_user_role()`; RLS policies; seed one store.
- **P1-04 Supabase clients:** browser and server clients, middleware for session refresh.
- **P1-05 Login:** `/login` page and sign-out, with redirect rules by role (riders go to `/deliveries`).
- **P1-06 Guards:** a server helper to get the user, profile, and role; role-guard utility; "no store" and "account disabled" screens.
- **P1-07 App shell:** sidebar (tablet/desktop), bottom nav (mobile), top bar with user menu; navigation filtered by role.
- **P1-08 Placeholder pages:** dashboard, sales, inventory, customers, deliveries, payroll, reports, 404, no-access.
- **P1-09 Team page (owner):** list members, change role, activate/deactivate.
- **P1-10 Settings page (owner):** edit store name, address, phone.
- **P1-11 PWA manifest:** `app/manifest.ts` and placeholder icons.
- **P1-12 README:** setup steps and how to promote the first owner.

### P2 Inventory
- **P2-01** SQL: `products`, `inventory`, `stock_movements` with RLS.
- **P2-02** Products list and add/edit form (owner).
- **P2-03** Inventory overview: full and empty per product, with low-stock badges.
- **P2-04** Stock adjustment action (writes a `stock_movements` row and updates counts in one transaction, via a Postgres function).
- **P2-05** Supplier refill form (empties out, full in).
- **P2-06** Low-stock alert block on the dashboard placeholder.

### P3 POS and sales
- **P3-01** SQL: `orders`, `order_items`, `payments`, `cylinder_deposits`, and a Postgres function `create_sale(...)` that handles exchange and new-with-deposit atomically.
- **P3-02** POS screen: product tiles, quantity, sale type toggle (exchange / new), cart.
- **P3-03** Payment step: cash, GCash/Maya, credit; change calculation.
- **P3-04** Receipt view (print and share).
- **P3-05** Sales history list with filters.
- **P3-06** Daily closing: expected vs counted cash.

### P4 Customers and credit
- **P4-01** SQL: `customers`, link orders, balance view.
- **P4-02** Customer list, search, add/edit.
- **P4-03** Customer detail: history, balance, held cylinders and deposits.
- **P4-04** Record credit payment; return a cylinder and refund or credit the deposit.
- **P4-05** Pick a customer in POS; repeat-last-order shortcut.

### P5 Deliveries and notifications
- **P5-01** SQL: `deliveries`, `notifications`, realtime enabled.
- **P5-02** New delivery order form (call, Messenger, walk-in).
- **P5-03** Assign rider and status flow with a board view.
- **P5-04** Rider mobile view: own deliveries, mark delivered, collect payment.
- **P5-05** Realtime updates and in-app notification bell.
- **P5-06** Push notifications (service worker) for staff and riders.
- **P5-07** SMS to customers via a provider route handler, with owner toggles per event.

### P6 Payroll
- **P6-01** SQL: `employees`, `attendance`, `cash_advances`, `payroll_runs`, `payslips` with owner-only RLS.
- **P6-02** Employee list and form (monthly salary).
- **P6-03** Attendance entry (monthly grid).
- **P6-04** Cash advances and repayments.
- **P6-05** Monthly payroll run: base minus absences, advances, and statutory deductions.
- **P6-06** Printable payslip.

### P7 Dashboard and polish
- **P7-01** Dashboard cards: today's sales, deliveries in progress, low stock, unpaid balances.
- **P7-02** Charts: weekly and monthly sales, top customers.
- **P7-03** Expenses and reports; CSV export.
- **P7-04** UX pass, mobile checks, empty states, error handling.
- **P7-05** Test RLS across two stores; fix gaps.

## 13. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Cylinder and deposit logic is complex | Put it in Postgres functions with clear rules; test with a written scenario list before the UI |
| Free AI usage runs out | Task cards, small contexts, commit often, manual setup steps |
| SMS cost and provider setup | Choose a provider before P5; owner toggles per event |
| Scope creep | The non-goals list is the boundary; log new ideas in a backlog |
| Data leaks between stores | RLS on every table and a two-store test in P7 |

## 14. After the MVP: selling it

1. Pilot period at the first store and fix issues from real use.
2. Store onboarding flow (create store, invite staff).
3. Subscription billing and a pricing page (low monthly fee per store; SMS at cost or as an add-on).
4. Simple landing page and a demo store with sample data.
5. Later: customer ordering page, multi-branch, dark mode.

## 15. Open questions

- Which SMS provider to use for the Philippines?
- Does the store print receipts or only share digitally?
- Which statutory deductions (SSS, PhilHealth, Pag-IBIG) should payroll include at launch?
- Any other brands or sizes beyond the standard ones?

## 16. Security checklist

No system can be promised "unhackable". The goal is layered defense so one mistake does not expose data. Re-check this list before every phase ships and before the first real store goes live.

**Database (Supabase)**
- [ ] RLS is enabled on **every** table, with `store_id = current_store_id()` as the base rule.
- [ ] `anon` has no table or function access (run `0002_security_hardening.sql`).
- [ ] Clients get only the column-level `UPDATE` grants they need; no `INSERT` or `DELETE` unless a policy exists.
- [ ] Multi-step changes (sales, stock, payroll) live in Postgres functions that check role and store inside the function. Any new `SECURITY DEFINER` function sets `search_path = ''` and revokes access from `anon`.
- [ ] Run the RLS tests (end of `0002`) after each phase that adds tables, and use the Supabase **Security Advisor** to catch missing RLS.

**Supabase project settings**
- [ ] Disable public sign-ups (Authentication settings), since staff accounts are created by you.
- [ ] Set a strong minimum password length. Turn on MFA (TOTP) for the owner account.
- [ ] Set the correct Site URL and Redirect URLs. Keep Supabase's built-in rate limits on.
- [ ] Never expose the `service_role` key. It must never start with `NEXT_PUBLIC_` and never appear in client code or git.
- [ ] Enable MFA on your Supabase, Vercel, and GitHub accounts. Keep `.env.local` out of git.

**Next.js**
- [ ] Keep Next.js updated. A past middleware bypass bug (CVE-2025-29927) showed that middleware alone must not be your only auth check.
- [ ] On the server, use `supabase.auth.getUser()` (it validates the token), not `getSession()`.
- [ ] Every Server Action and Route Handler re-checks the user and role itself. They are public endpoints.
- [ ] Validate all input with Zod. Never trust `role` or `store_id` sent from the browser; read them from the database.
- [ ] Webhook and SMS routes verify a secret or signature. API keys for SMS and push stay server-side.

**Data and operations**
- [ ] Payroll and expenses are owner-only at the RLS level, not just hidden in the UI.
- [ ] Regular backups (the free tier has limited recovery options, so export on a schedule).
- [ ] Do not store card numbers or government IDs. Keep personal data minimal (Data Privacy Act of 2012).
- [ ] Log sensitive actions (role changes, payroll runs, stock adjustments, voided sales) with who and when.