"use client";

import { useState, useTransition } from "react";
import { payUtang } from "./utang-actions";

export function PayUtangButton({ saleId, balance }: { saleId: string; balance: number }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(String(balance)); // default: pay in full
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    setError(null);
    startTransition(async () => {
      const res = await payUtang(saleId, Number(amount));
      if (res.ok) setOpen(false);
      else setError(res.error);
    });
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-neutral-50"
      >
        Pay utang
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <input
          type="number"
          inputMode="decimal"
          min={0}
          max={balance}
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="w-28 rounded-md border px-2 py-1.5 text-sm"
        />
        <button
          onClick={submit}
          disabled={pending}
          className="rounded-md bg-black px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
        >
          {pending ? "Saving..." : "Confirm"}
        </button>
        <button onClick={() => setOpen(false)} className="text-sm text-neutral-500">
          Cancel
        </button>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}