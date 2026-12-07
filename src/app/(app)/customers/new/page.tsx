import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { CustomerForm } from "../customer-form";
import { createCustomer } from "../actions";

export default async function NewCustomerPage() {
  await requireRole(["owner", "cashier"]);

  return (
    <div className="mx-auto max-w-3xl rounded-3xl bg-[#0d0f14] p-6 font-sans text-neutral-100 ring-1 ring-white/[0.06]">
      <Link
        href="/customers"
        className="inline-flex items-center gap-1 text-sm text-neutral-400 transition hover:text-neutral-100"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Customers
      </Link>
      <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight">Add customer</h1>
      <p className="mt-0.5 text-sm text-neutral-400">Only a name is required.</p>

      <div className="mt-5 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5">
        <CustomerForm
          action={createCustomer}
          submitLabel="Save customer"
          cancelHref="/customers"
        />
      </div>
    </div>
  );
}
