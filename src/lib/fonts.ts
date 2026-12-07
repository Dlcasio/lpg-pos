import { Manrope, Sora } from "next/font/google";

// latin-ext is needed so the peso sign renders correctly.
export const body = Manrope({
  subsets: ["latin", "latin-ext"],
  variable: "--font-body",
  display: "swap",
});

export const display = Sora({
  subsets: ["latin", "latin-ext"],
  variable: "--font-display",
  display: "swap",
});