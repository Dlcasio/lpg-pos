import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ArrowLeft } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { CustomerForm } from "../../customer-form";
import { updateCustomer } from "../../actions";

export default async function EditCustomerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(["owner", "cashier"]);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  const { data: customer } = await supabase
    .from("customers")
    .select("id, name, phone, address, notes, is_walk_in")
    .eq("id", id)
    .maybeSingle();

  // The Walk-in customer can't be edited.
  if (!customer || customer.is_walk_in) notFound();

  return (
    <div className="mx-auto max-w-3xl rounded-3xl bg-[#0d0f14] p-6 font-sans text-neutral-100 ring-1 ring-white/[0.06]">
      <Link
        href={`/customers/${customer.id}`}
        className="inline-flex items-center gap-1 text-sm text-neutral-400 transition hover:text-neutral-100"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {customer.name}
      </Link>
      <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight">Edit customer</h1>

      <div className="mt-5 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5">
        <CustomerForm
          action={updateCustomer}
          submitLabel="Save changes"
          cancelHref={`/customers/${customer.id}`}
          customer={customer}
        />
      </div>
    </div>
  );
}
