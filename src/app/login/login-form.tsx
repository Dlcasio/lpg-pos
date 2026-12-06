"use client";

import { useActionState } from "react";
import { Flame } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signIn, type LoginState } from "./actions";

const initialState: LoginState = { error: null };

const inputClass =
  "h-11 w-full rounded-xl border border-neutral-200 bg-white px-4 text-base " +
  "outline-none transition placeholder:text-neutral-400 " +
  "focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20";

export default function LoginForm() {
  const [state, formAction, pending] = useActionState(signIn, initialState);

  return (
    <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-8">
      <div className="flex flex-col items-center text-center">
        <div className="flex size-12 items-center justify-center rounded-xl bg-orange-600 text-white">
          <Flame className="size-6" aria-hidden="true" />
        </div>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight">
          Welcome back
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          Sign in to manage your store
        </p>
      </div>

      <form action={formAction} className="mt-8 space-y-5">
        <div className="space-y-2">
          <label htmlFor="email" className="text-sm font-medium">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            placeholder="you@example.com"
            className={inputClass}
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="password" className="text-sm font-medium">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className={inputClass}
          />
        </div>

        {state.error ? (
          <p role="alert" className="text-sm text-red-600">
            {state.error}
          </p>
        ) : null}

        <Button
          type="submit"
          disabled={pending}
          className="h-11 w-full rounded-xl bg-orange-600 text-base text-white hover:bg-orange-700"
        >
          {pending ? "Signing in..." : "Sign in"}
        </Button>
      </form>
    </div>
  );
}