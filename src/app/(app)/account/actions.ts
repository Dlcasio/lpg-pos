"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error: string | null; success: string | null };

const SIGN_IN_AGAIN = "Please sign in again.";

type Supabase = Awaited<ReturnType<typeof createClient>>;

// Always take the user from the login session, never from the form.
async function getUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

// Changing email or password requires the current password again.
async function currentPasswordIsValid(
  supabase: Supabase,
  email: string,
  password: string,
) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return !error;
}

function str(formData: FormData, key: string) {
  return String(formData.get(key) ?? "");
}

// ---------------------------------------------------------------
// Display name (shown on sales and in the app)
// ---------------------------------------------------------------
const nameSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, "Please enter a name.")
    .max(80, "Name is too long (80 characters max)."),
});

export async function updateDisplayName(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = nameSchema.safeParse({ fullName: str(formData, "fullName") });
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message, success: null };
  }

  const { supabase, user } = await getUser();
  if (!user) return { error: SIGN_IN_AGAIN, success: null };

  const { error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data.fullName })
    .eq("id", user.id);

  if (error) {
    return { error: "Couldn't save your name. Please try again.", success: null };
  }

  revalidatePath("/", "layout");
  return { error: null, success: "Name updated." };
}

// ---------------------------------------------------------------
// Email
// ---------------------------------------------------------------
const emailSchema = z.object({
  email: z.email("Please enter a valid email.").max(254),
  currentPassword: z
    .string()
    .min(1, "Enter your current password.")
    .max(200),
});

export async function updateEmail(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = emailSchema.safeParse({
    email: str(formData, "email").trim().toLowerCase(),
    currentPassword: str(formData, "currentPassword"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message, success: null };
  }

  const { supabase, user } = await getUser();
  if (!user || !user.email) return { error: SIGN_IN_AGAIN, success: null };

  if (parsed.data.email === user.email.toLowerCase()) {
    return { error: "That is already your email.", success: null };
  }

  if (
    !(await currentPasswordIsValid(
      supabase,
      user.email,
      parsed.data.currentPassword,
    ))
  ) {
    return { error: "Current password is incorrect.", success: null };
  }

  const { error } = await supabase.auth.updateUser({ email: parsed.data.email });
  if (error) {
    return {
      error: "Couldn't change the email. It may already be in use.",
      success: null,
    };
  }

  revalidatePath("/", "layout");
  return {
    error: null,
    success:
      "Email change requested. If you receive a confirmation email, open the link to finish. Keep signing in with your old email until then.",
  };
}

// ---------------------------------------------------------------
// Password
// ---------------------------------------------------------------
const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password.").max(200),
    newPassword: z
      .string()
      .min(12, "Use at least 12 characters.")
      .max(72, "Use 72 characters or fewer."),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "The new passwords don't match.",
    path: ["confirmPassword"],
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    message: "Choose a password you haven't used here before.",
    path: ["newPassword"],
  });

export async function updatePassword(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = passwordSchema.safeParse({
    currentPassword: str(formData, "currentPassword"),
    newPassword: str(formData, "newPassword"),
    confirmPassword: str(formData, "confirmPassword"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message, success: null };
  }

  const { supabase, user } = await getUser();
  if (!user || !user.email) return { error: SIGN_IN_AGAIN, success: null };

  if (
    !(await currentPasswordIsValid(
      supabase,
      user.email,
      parsed.data.currentPassword,
    ))
  ) {
    return { error: "Current password is incorrect.", success: null };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.newPassword,
  });
  if (error) {
    return {
      error: "Couldn't change the password. Try a longer or less common one.",
      success: null,
    };
  }

  // Sign out every other device that is still using the old password.
  await supabase.auth.signOut({ scope: "others" });

  return {
    error: null,
    success: "Password changed. Other devices were signed out.",
  };
}
