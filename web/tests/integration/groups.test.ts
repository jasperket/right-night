import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db";
import { groupMembers } from "@/db/schema";
import {
  acceptInvite,
  createGroup,
  findInvite,
  getGroup,
  getInviteLink,
  listGroups,
} from "@/groups/service";
import { createUser } from "./helpers/users";

const { db, close } = getDb();

beforeEach(async () => {
  await db.execute(sql`truncate groups, users cascade`);
});

afterAll(async () => {
  await close();
});

describe("Groups", () => {
  it("makes the person who creates a Group its organizer", async () => {
    const ana = await createUser(db, "Ana");

    const group = await createGroup(db, { name: "Friday crew", organizerId: ana.id });

    expect(await getGroup(db, group.id, ana.id)).toMatchObject({
      name: "Friday crew",
      role: "organizer",
      members: [{ userId: ana.id, name: "Ana", role: "organizer" }],
    });
  });

  it("is not found for someone who is not a member", async () => {
    const ana = await createUser(db, "Ana");
    const stranger = await createUser(db, "Sam");
    const group = await createGroup(db, { name: "Friday crew", organizerId: ana.id });

    expect(await getGroup(db, group.id, stranger.id)).toBeNull();
  });

  it("lists only the Groups a person belongs to, with their role", async () => {
    const ana = await createUser(db, "Ana");
    const sam = await createUser(db, "Sam");
    const crew = await createGroup(db, { name: "Friday crew", organizerId: ana.id });
    await createGroup(db, { name: "Sam's book club", organizerId: sam.id });

    expect(await listGroups(db, ana.id)).toEqual([
      { id: crew.id, name: "Friday crew", role: "organizer" },
    ]);
  });

  it("is not found for an id that is not a Group", async () => {
    const ana = await createUser(db, "Ana");

    expect(await getGroup(db, "not-a-group", ana.id)).toBeNull();
  });
});

const day = 24 * 60 * 60 * 1000;

async function groupOf(organizerName: string) {
  const organizer = await createUser(db, organizerName);
  const group = await createGroup(db, { name: "Friday crew", organizerId: organizer.id });
  return { organizer, group };
}

async function inviteToken(groupId: string, organizerId: string, now = new Date()) {
  const link = await getInviteLink(db, groupId, organizerId, now);
  if (!link.ok) throw new Error(`expected an Invite, got ${link.error}`);
  return link.token;
}

describe("Invites", () => {
  it("gives the organizer the same invite link until it expires", async () => {
    const { organizer, group } = await groupOf("Ana");
    const now = new Date();

    const first = await inviteToken(group.id, organizer.id, now);
    const again = await inviteToken(group.id, organizer.id, new Date(now.getTime() + day));
    const afterExpiry = await inviteToken(group.id, organizer.id, new Date(now.getTime() + 8 * day));

    expect(again).toBe(first);
    expect(afterExpiry).not.toBe(first);
  });

  it("does not give members or strangers an invite link", async () => {
    const { group, organizer } = await groupOf("Ana");
    const member = await createUser(db, "Ben");
    const stranger = await createUser(db, "Sam");
    await acceptInvite(db, await inviteToken(group.id, organizer.id), member.id, new Date());

    expect(await getInviteLink(db, group.id, member.id, new Date())).toEqual({
      ok: false,
      error: "forbidden",
    });
    expect(await getInviteLink(db, group.id, stranger.id, new Date())).toEqual({
      ok: false,
      error: "not_found",
    });
  });

  it("names the Group an invite link joins", async () => {
    const { organizer, group } = await groupOf("Ana");
    const token = await inviteToken(group.id, organizer.id);

    expect(await findInvite(db, token, new Date())).toEqual({
      status: "usable",
      groupId: group.id,
      groupName: "Friday crew",
    });
  });

  it("joins the Group as a member", async () => {
    const { organizer, group } = await groupOf("Ana");
    const ben = await createUser(db, "Ben");
    const token = await inviteToken(group.id, organizer.id);

    const joined = await acceptInvite(db, token, ben.id, new Date());

    expect(joined).toEqual({ status: "joined", groupId: group.id });
    expect((await getGroup(db, group.id, ben.id))?.members).toEqual([
      { userId: organizer.id, name: "Ana", role: "organizer" },
      { userId: ben.id, name: "Ben", role: "member" },
    ]);
  });

  it("keeps one membership when the same person joins twice", async () => {
    const { organizer, group } = await groupOf("Ana");
    const ben = await createUser(db, "Ben");
    const token = await inviteToken(group.id, organizer.id);

    await acceptInvite(db, token, ben.id, new Date());
    const again = await acceptInvite(db, token, ben.id, new Date());

    expect(again).toEqual({ status: "joined", groupId: group.id });
    expect((await getGroup(db, group.id, ben.id))?.members).toHaveLength(2);
  });

  it("keeps the organizer an organizer when they open their own invite link", async () => {
    const { organizer, group } = await groupOf("Ana");
    const token = await inviteToken(group.id, organizer.id);

    await acceptInvite(db, token, organizer.id, new Date());

    expect((await getGroup(db, group.id, organizer.id))?.role).toBe("organizer");
  });

  it("refuses an expired invite link", async () => {
    const { organizer, group } = await groupOf("Ana");
    const ben = await createUser(db, "Ben");
    const created = new Date();
    const token = await inviteToken(group.id, organizer.id, created);
    const later = new Date(created.getTime() + 8 * day);

    expect(await findInvite(db, token, later)).toEqual({ status: "expired" });
    expect(await acceptInvite(db, token, ben.id, later)).toEqual({ status: "expired" });
    expect(await getGroup(db, group.id, ben.id)).toBeNull();
  });

  it("refuses an unknown invite link", async () => {
    const ben = await createUser(db, "Ben");

    expect(await findInvite(db, "no-such-token", new Date())).toEqual({ status: "unknown" });
    expect(await acceptInvite(db, "no-such-token", ben.id, new Date())).toEqual({
      status: "unknown",
    });
    expect(await db.select().from(groupMembers)).toEqual([]);
  });
});
