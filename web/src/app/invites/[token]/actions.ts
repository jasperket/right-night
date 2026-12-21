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

// Name + email → magic link; the link signs them in and brings them back here to join.
export async function requestJoin(token: string, formData: FormData) {
  const invitePath = `/invites/${encodeURIComponent(token)}`;
  const invite = await findInvite(getDb().db, token, new Date());
  if (invite.status !== "usable") redirect(invitePath);
  const form = joinForm.safeParse(Object.fromEntries(formData));
  if (!form.success) redirect(`${invitePath}?error=invalid`);
  const sent = await sendMagicLink(form.data, invitePath, `${invitePath}?error=link`);
  if (!sent.ok) redirect(`${invitePath}?error=${sent.error}`);
  redirect("/sign-in/check-email");
}

// Joining takes a click (a POST that Next checks for same-origin), so a link or image can't
// make a signed-in person join a Group they never chose.
export async function joinAsCurrentUser(token: string) {
  const invitePath = `/invites/${encodeURIComponent(token)}`;
  const user = await requireUser(invitePath);
  const joined = await acceptInvite(getDb().db, token, user.id, new Date());
  if (joined.status !== "joined") redirect(invitePath);
  redirect(`/groups/${joined.groupId}`);
}
