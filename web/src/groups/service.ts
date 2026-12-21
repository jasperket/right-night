import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { groupMembers, groups, users } from "@/db/schema";
import type { MemberRole } from "@/domain/group";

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
