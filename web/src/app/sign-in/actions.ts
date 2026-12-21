"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAuth } from "@/auth";
import { sendMagicLink } from "@/auth/magic-link";
import { safeReturnPath } from "@/auth/return-path";

const signInForm = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.email().trim().toLowerCase(),
});

export async function requestSignIn(formData: FormData) {
  const next = safeReturnPath(formData.get("next"));
  const form = signInForm.safeParse(Object.fromEntries(formData));
  if (!form.success) {
    redirect(`/sign-in?error=invalid&next=${encodeURIComponent(next)}`);
  }
  const sent = await sendMagicLink(form.data, next, "/sign-in?error=link");
  if (!sent.ok) redirect(`/sign-in?error=${sent.error}&next=${encodeURIComponent(next)}`);
  redirect("/sign-in/check-email");
}

export async function signOut() {
  await getAuth().api.signOut({ headers: await headers() });
  redirect("/");
}
