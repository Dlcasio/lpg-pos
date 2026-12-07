import { Plus_Jakarta_Sans } from "next/font/google";

// Font for the whole Customers section (list, forms, toggle).
export const customersFont = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
});

// Full-width page shell shared by the list and its loading skeleton.
export const shellClass =
  "flex h-[calc(100dvh-3rem)] min-h-[560px] w-full flex-col gap-5 rounded-2xl " +
  "bg-[#0b0d12] p-4 text-neutral-100 ring-1 ring-white/[0.06] sm:p-6 lg:p-8 " +
  customersFont.className;