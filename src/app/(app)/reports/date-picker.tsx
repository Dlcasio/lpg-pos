"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { CalendarDays } from "lucide-react";

const input =
  "h-10 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-neutral-100 outline-none transition " +
  "[color-scheme:dark] focus:border-orange-500/70 focus:ring-4 focus:ring-orange-500/15 disabled:opacity-60";

// Pick one date to see that day. Pick a second date ("To") to see a range.
export function DatePicker({
  from,
  to,
  max,
}: {
  from: string;
  to: string;
  max: string; // today, YYYY-MM-DD
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  const go = (f: string, t: string) =>
    start(() => router.push(`/reports?from=${f}&to=${t}`));

  return (
    <div className="flex items-center gap-2" aria-busy={pending}>
      <CalendarDays className="size-4 text-neutral-500" aria-hidden="true" />
      <label className="sr-only" htmlFor="rp-from">
        From date
      </label>
      <input
        id="rp-from"
        type="date"
        value={from}
        max={max}
        disabled={pending}
        onChange={(e) => e.target.value && go(e.target.value, e.target.value)}
        className={input}
      />
      <span className="text-sm text-neutral-500">to</span>
      <label className="sr-only" htmlFor="rp-to">
        To date
      </label>
      <input
        id="rp-to"
        type="date"
        value={to}
        min={from}
        max={max}
        disabled={pending}
        onChange={(e) => e.target.value && go(from, e.target.value)}
        className={input}
      />
    </div>
  );
}
