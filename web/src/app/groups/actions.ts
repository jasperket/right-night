"use server";

import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { getEnv } from "@/config/env";
import { getDb } from "@/db";
import { requireUser } from "@/auth/session";
import { createGroup, getInviteLink } from "@/groups/service";
import { planNight } from "@/nights/service";

const groupForm = z.object({ name: z.string().trim().min(1).max(80) });

export async function createGroupAction(formData: FormData) {
  const user = await requireUser("/groups/new");
  const form = groupForm.safeParse(Object.fromEntries(formData));
  if (!form.success) redirect("/groups/new?error=invalid");
  const group = await createGroup(getDb().db, { name: form.data.name, organizerId: user.id });
  redirect(`/groups/${group.id}`);
}

export async function inviteLinkAction(groupId: string): Promise<string> {
  const user = await requireUser(`/groups/${groupId}`);
  const link = await getInviteLink(getDb().db, groupId, user.id, new Date());
  if (!link.ok && link.error === "not_found") notFound();
  if (!link.ok) throw new Error("Only the organizer can invite people.");
  return new URL(`/invites/${link.token}`, getEnv().BETTER_AUTH_URL).href;
}

export async function planNightAction(groupId: string) {
  const user = await requireUser(`/groups/${groupId}`);
  const night = await planNight(getDb().db, groupId, user.id);
  if (!night.ok && night.error === "not_found") notFound();
  if (!night.ok) throw new Error("Only the organizer can plan a Night.");
  redirect(`/nights/${night.id}`);
}
