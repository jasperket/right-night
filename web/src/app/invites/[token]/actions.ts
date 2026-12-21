"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { sendMagicLink } from "@/auth/magic-link";
import { requireUser } from "@/auth/session";
import { getDb } from "@/db";
import { acceptInvite, findInvite } from "@/groups/service";

const joinForm = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.email().trim().toLowerCase(),
});

// Name + email → magic link; the link signs them in and lands on .../accept, which joins.
export async function requestJoin(token: string, formData: FormData) {
  const invitePath = `/invites/${encodeURIComponent(token)}`;
  const invite = await findInvite(getDb().db, token, new Date());
  if (invite.status !== "usable") redirect(invitePath);
  const form = joinForm.safeParse(Object.fromEntries(formData));
  if (!form.success) redirect(`${invitePath}?error=invalid`);
  const sent = await sendMagicLink(form.data, `${invitePath}/accept`, `${invitePath}?error=link`);
  if (!sent.ok) redirect(`${invitePath}?error=${sent.error}`);
  redirect("/sign-in/check-email");
}

// Someone already signed in joins with one click.
export async function joinAsCurrentUser(token: string) {
  const invitePath = `/invites/${encodeURIComponent(token)}`;
  const user = await requireUser(invitePath);
  const joined = await acceptInvite(getDb().db, token, user.id, new Date());
  if (joined.status !== "joined") redirect(invitePath);
  redirect(`/groups/${joined.groupId}`);
}
