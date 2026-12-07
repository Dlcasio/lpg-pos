"use client";

import { useActionState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  updateDisplayName,
  updateEmail,
  updatePassword,
  type FormState,
} from "./actions";

const initialState: FormState = { error: null, success: null };

const inputClass =
  "h-11 w-full rounded-xl border border-neutral-200 bg-white px-4 text-base " +
  "outline-none transition placeholder:text-neutral-400 " +
  "focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-6">
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-neutral-500">{description}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Field({
  id,
  label,
  ...props
}: { id: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input id={id} name={id} className={inputClass} {...props} />
    </div>
  );
}

function Message({ state }: { state: FormState }) {
  if (state.error) {
    return (
      <p role="alert" className="text-sm text-red-600">
        {state.error}
      </p>
    );
  }
  if (state.success) {
    return (
      <p role="status" className="text-sm text-emerald-700">
        {state.success}
      </p>
    );
  }
  return null;
}

function Submit({ pending, label }: { pending: boolean; label: string }) {
  return (
    <Button
      type="submit"
      disabled={pending}
      className="h-11 rounded-xl bg-orange-600 px-6 text-white hover:bg-orange-700"
    >
      {pending ? "Saving..." : label}
    </Button>
  );
}

export function AccountForms({
  fullName,
  email,
}: {
  fullName: string;
  email: string;
}) {
  const [nameState, nameAction, namePending] = useActionState(
    updateDisplayName,
    initialState,
  );
  const [emailState, emailAction, emailPending] = useActionState(
    updateEmail,
    initialState,
  );
  const [pwState, pwAction, pwPending] = useActionState(
    updatePassword,
    initialState,
  );

  return (
    <div className="space-y-6">
      <Section
        title="Name"
        description="This name is shown on the sales you record. You sign in with your email, not your name."
      >
        <form action={nameAction} className="max-w-md space-y-4">
          <Field
            id="fullName"
            label="Display name"
            defaultValue={fullName}
            autoComplete="name"
            maxLength={80}
            required
          />
          <Message state={nameState} />
          <Submit pending={namePending} label="Save name" />
        </form>
      </Section>

      <Section
        title="Email"
        description={`Your current email is ${email}. Enter your password to change it.`}
      >
        <form action={emailAction} className="max-w-md space-y-4">
          <Field
            id="email"
            label="New email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
          />
          <Field
            id="currentPassword"
            label="Current password"
            type="password"
            autoComplete="current-password"
            required
          />
          <Message state={emailState} />
          <Submit pending={emailPending} label="Change email" />
        </form>
      </Section>

      <Section
        title="Password"
        description="Use at least 12 characters. Other devices will be signed out."
      >
        <form action={pwAction} className="max-w-md space-y-4">
          <Field
            id="currentPassword"
            label="Current password"
            type="password"
            autoComplete="current-password"
            required
          />
          <Field
            id="newPassword"
            label="New password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={72}
            required
          />
          <Field
            id="confirmPassword"
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={72}
            required
          />
          <Message state={pwState} />
          <Submit pending={pwPending} label="Change password" />
        </form>
      </Section>
    </div>
  );
}
