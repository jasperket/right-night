import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, gt } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { groupMembers, groups, invites, users } from "@/db/schema";
import { can, inviteExpiresAt, isInviteUsable, type MemberRole } from "@/domain/group";

// Group ids are uuids; anything else is an unknown Group, not a database error.
export const isGroupId = (id: string) => z.uuid().safeParse(id).success;

export async function createGroup(db: Db, input: { name: string; organizerId: string }) {
  return db.transaction(async (tx) => {
    const [group] = await tx
      .insert(groups)
      .values({ name: input.name })
      .returning({ id: groups.id });
    await tx
      .insert(groupMembers)
      .values({ groupId: group.id, userId: input.organizerId, role: "organizer" });
    return group;
  });
}

// The Groups a user belongs to, oldest membership first.
export async function listGroups(db: Db, userId: string) {
  return db
    .select({ id: groups.id, name: groups.name, role: groupMembers.role })
    .from(groupMembers)
    .innerJoin(groups, eq(groups.id, groupMembers.groupId))
    .where(eq(groupMembers.userId, userId))
    .orderBy(asc(groupMembers.createdAt));
}

// The user's role in a Group, or null when they are not a member.
export async function getMemberRole(
  db: Db,
  groupId: string,
  userId: string,
): Promise<MemberRole | null> {
  if (!isGroupId(groupId)) return null;
  const [member] = await db
    .select({ role: groupMembers.role })
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, userId)));
  return member?.role ?? null;
}

// A Group as seen by one of its members; null for anyone else.
export async function getGroup(db: Db, groupId: string, userId: string) {
  const role = await getMemberRole(db, groupId, userId);
  if (!role) return null;
  const [group] = await db
    .select({ id: groups.id, name: groups.name })
    .from(groups)
    .where(eq(groups.id, groupId));
  const members = await db
    .select({ userId: users.id, name: users.name, role: groupMembers.role })
    .from(groupMembers)
    .innerJoin(users, eq(users.id, groupMembers.userId))
    .where(eq(groupMembers.groupId, groupId))
    .orderBy(asc(groupMembers.createdAt));
  return { ...group, role, members };
}

export type InviteLinkResult =
  | { ok: true; token: string }
  | { ok: false; error: "not_found" | "forbidden" };

// The Group's current invite token, made when there is none or the last one expired.
export async function getInviteLink(
  db: Db,
  groupId: string,
  userId: string,
  now: Date,
): Promise<InviteLinkResult> {
  const role = await getMemberRole(db, groupId, userId);
  if (!role) return { ok: false, error: "not_found" };
  if (!can(role, "invite_members")) return { ok: false, error: "forbidden" };

  const [current] = await db
    .select({ token: invites.token })
    .from(invites)
    .where(and(eq(invites.groupId, groupId), gt(invites.expiresAt, now)))
    .orderBy(desc(invites.expiresAt))
    .limit(1);
  if (current) return { ok: true, token: current.token };

  const token = randomBytes(24).toString("base64url");
  await db
    .insert(invites)
    .values({ groupId, token, createdAt: now, expiresAt: inviteExpiresAt(now) });
  return { ok: true, token };
}

export type FindInviteResult =
  | { status: "usable"; groupId: string; groupName: string }
  | { status: "expired" }
  | { status: "unknown" };

export async function findInvite(db: Db, token: string, now: Date): Promise<FindInviteResult> {
  const [invite] = await db
    .select({ groupId: invites.groupId, groupName: groups.name, expiresAt: invites.expiresAt })
    .from(invites)
    .innerJoin(groups, eq(groups.id, invites.groupId))
    .where(eq(invites.token, token));
  if (!invite) return { status: "unknown" };
  if (!isInviteUsable(invite, now)) return { status: "expired" };
  return { status: "usable", groupId: invite.groupId, groupName: invite.groupName };
}

export type AcceptInviteResult =
  | { status: "joined"; groupId: string }
  | { status: "expired" }
  | { status: "unknown" };

// Makes the user a member of the invite's Group. Joining again changes nothing, so an
// organizer who opens their own link stays organizer.
export async function acceptInvite(
  db: Db,
  token: string,
  userId: string,
  now: Date,
): Promise<AcceptInviteResult> {
  const invite = await findInvite(db, token, now);
  if (invite.status !== "usable") return invite;
  await db
    .insert(groupMembers)
    .values({ groupId: invite.groupId, userId, role: "member" })
    .onConflictDoNothing();
  return { status: "joined", groupId: invite.groupId };
}
