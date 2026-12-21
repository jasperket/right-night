"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAuth } from "@/auth";
import { safeReturnPath } from "@/auth/return-path";

const signInForm = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.email().trim().toLowerCase(),
});

// Emails a magic link; `callbackURL` is where the link lands once it signs the person in.
export async function sendMagicLink(
  input: { name: string; email: string },
  callbackURL: string,
  errorCallbackURL: string,
) {
  await getAuth().api.signInMagicLink({
    body: { ...input, callbackURL, newUserCallbackURL: callbackURL, errorCallbackURL },
    headers: await headers(),
  });
}

export async function requestSignIn(formData: FormData) {
  const next = safeReturnPath(formData.get("next"));
  const form = signInForm.safeParse(Object.fromEntries(formData));
  if (!form.success) {
    redirect(`/sign-in?error=invalid&next=${encodeURIComponent(next)}`);
  }
  await sendMagicLink(form.data, next, "/sign-in?error=link");
  redirect("/sign-in/check-email");
}

export async function signOut() {
  await getAuth().api.signOut({ headers: await headers() });
  redirect("/");
}
