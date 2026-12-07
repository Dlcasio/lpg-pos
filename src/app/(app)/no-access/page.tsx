import Link from "next/link";
import { streamed } from "@/components/streamed";
export const instant = false;
export default function NoAccessPage() {
  return (
    <div className="mx-auto max-w-md pt-16 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">No access</h1>
      <p className="mt-2 text-sm text-neutral-500">
        Your role doesn't have permission to open this page.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex h-11 items-center rounded-xl bg-orange-600 px-5 text-sm font-medium text-white hover:bg-orange-700"
      >
        Go to my home
      </Link>
    </div>
  );
}
