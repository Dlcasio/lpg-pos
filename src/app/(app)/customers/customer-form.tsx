"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { FormState } from "./actions";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  submitLabel: string;
  cancelHref: string;
  customer?: {
    id: string;
    name: string;
    phone: string | null;
    address: string | null;
    notes: string | null;
  };
};

const inputClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 text-sm text-neutral-100 " +
  "outline-none transition placeholder:text-neutral-500 " +
  "focus:border-orange-500/70 focus:bg-white/[0.06] focus:ring-4 focus:ring-orange-500/15";

const labelClass = "text-sm font-medium text-neutral-200";
const optional = <span className="font-normal text-neutral-500">(optional)</span>;

export function CustomerForm({ action, submitLabel, cancelHref, customer }: Props) {
  const [state, formAction, pending] = useActionState(action, { error: null });

  return (
    <form action={formAction} className="grid gap-4 md:grid-cols-2">
      {customer ? <input type="hidden" name="id" value={customer.id} /> : null}

      <div className="space-y-1.5">
        <label htmlFor="name" className={labelClass}>
          Name
        </label>
        <input
          id="name"
          name="name"
          required
          maxLength={80}
          autoComplete="off"
          defaultValue={customer?.name ?? ""}
          placeholder="Full name"
          className={`${inputClass} h-11`}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="phone" className={labelClass}>
          Phone {optional}
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          maxLength={20}
          autoComplete="off"
          defaultValue={customer?.phone ?? ""}
          placeholder="0917 123 4567"
          className={`${inputClass} h-11`}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="address" className={labelClass}>
          Address {optional}
        </label>
        <textarea
          id="address"
          name="address"
          rows={4}
          maxLength={300}
          defaultValue={customer?.address ?? ""}
          placeholder="Street, barangay, landmark"
          className={`${inputClass} resize-none py-3`}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="notes" className={labelClass}>
          Notes {optional}
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={4}
          maxLength={500}
          defaultValue={customer?.notes ?? ""}
          placeholder="Anything useful to remember about this customer"
          className={`${inputClass} resize-none py-3`}
        />
      </div>

      {state.error ? (
        <p
          role="alert"
          className="rounded-xl bg-red-500/10 px-4 py-2.5 text-sm text-red-300 md:col-span-2"
        >
          {state.error}
        </p>
      ) : null}

      <div className="flex items-center justify-end gap-2 border-t border-white/[0.07] pt-4 md:col-span-2">
        <Link
          href={cancelHref}
          className="inline-flex h-11 items-center rounded-xl px-4 text-sm font-medium text-neutral-400 transition hover:bg-white/[0.06] hover:text-neutral-100"
        >
          Cancel
        </Link>
        <Button
          type="submit"
          disabled={pending}
          className="h-11 rounded-xl bg-orange-500 px-6 font-semibold text-neutral-950 hover:bg-orange-400"
        >
          {pending ? "Saving..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}
