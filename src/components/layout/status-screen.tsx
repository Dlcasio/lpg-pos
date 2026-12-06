import { Flame } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signOut } from "@/app/login/actions";

const COPY = {
  no_profile: {
    title: "Account not set up",
    body: "We couldn't find a profile for this account. Please contact the store owner.",
  },
  no_store: {
    title: "Waiting for assignment",
    body: "Your account isn't linked to a store yet. Ask the store owner to assign you.",
  },
  disabled: {
    title: "Account disabled",
    body: "This account has been turned off. Please contact the store owner.",
  },
} as const;

export function StatusScreen({
  status,
}: {
  status: "no_profile" | "no_store" | "disabled";
}) {
  const copy = COPY[status];

  return (
    <main className="flex min-h-svh items-center justify-center bg-neutral-50 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-8 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-orange-600 text-white">
          <Flame className="size-6" aria-hidden="true" />
        </div>
        <h1 className="mt-5 text-xl font-semibold tracking-tight">
          {copy.title}
        </h1>
        <p className="mt-2 text-sm text-neutral-500">{copy.body}</p>
        <form action={signOut} className="mt-6">
          <Button type="submit" variant="outline" className="h-11 w-full rounded-xl">
            Sign out
          </Button>
        </form>
      </div>
    </main>
  );
}
