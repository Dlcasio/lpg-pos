"use client";

import { useActionState } from "react";
import { setCustomerActive } from "./actions";

export function ActiveToggle({ id, active }: { id: string; active: boolean }) {
  const [state, formAction, pending] = useActionState(setCustomerActive, {
    error: null,
  });

  return (
    <form action={formAction} className="flex flex-col items-end gap-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="active" value={active ? "false" : "true"} />
      <button
        type="submit"
        disabled={pending}
        className={`inline-flex h-10 items-center rounded-xl border px-4 text-sm font-medium transition disabled:opacity-60 focus-visible:outline-none focus-visible:ring-4 ${
          active
            ? "border-red-500/25 bg-red-500/10 text-red-300 hover:bg-red-500/15 focus-visible:ring-red-500/20"
            : "border-emerald-500/25 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/15 focus-visible:ring-emerald-500/20"
        }`}
      >
        {pending ? "Saving..." : active ? "Turn off customer" : "Turn customer back on"}
      </button>
      {state.error ? (
        <p role="alert" className="max-w-xs text-right text-sm text-red-300">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
