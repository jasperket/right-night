import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db";
import { groupMembers } from "@/db/schema";
import { createGroup } from "@/groups/service";
import { getNight, listNights, planNight, startGeneration } from "@/nights/service";
import { createUser } from "./helpers/users";

const { db, close } = getDb();

const deps = { appBaseUrl: "http://localhost:3000", notifyN8n: async () => {} };

async function groupWithMember() {
  const organizer = await createUser(db, "Ana");
  const member = await createUser(db, "Ben");
  const stranger = await createUser(db, "Sam");
  const group = await createGroup(db, { name: "Friday crew", organizerId: organizer.id });
  await db.insert(groupMembers).values({ groupId: group.id, userId: member.id, role: "member" });
  return { group, organizer, member, stranger };
}

beforeEach(async () => {
  await db.execute(sql`truncate groups, users cascade`);
});

afterAll(async () => {
  await close();
});

describe("Night authorization", () => {
  it("lets the organizer plan a Night that the Group's members can see", async () => {
    const { group, organizer, member } = await groupWithMember();

    const planned = await planNight(db, group.id, organizer.id);

    expect(planned.ok).toBe(true);
    if (!planned.ok) return;
    expect(await getNight(db, planned.id, member.id)).toMatchObject({
      groupId: group.id,
      status: "collecting",
    });
  });

  it("lists a Group's Nights for its members only", async () => {
    const { group, organizer, member, stranger } = await groupWithMember();
    const planned = await planNight(db, group.id, organizer.id);
    if (!planned.ok) throw new Error("expected a Night");

    expect(await listNights(db, group.id, member.id)).toMatchObject([
      { id: planned.id, status: "collecting" },
    ]);
    expect(await listNights(db, group.id, stranger.id)).toBeNull();
  });

  it("does not let a member plan a Night", async () => {
    const { group, member } = await groupWithMember();

    expect(await planNight(db, group.id, member.id)).toEqual({
      ok: false,
      error: "forbidden",
    });
  });

  it("treats a non-member planning a Night as an unknown Group", async () => {
    const { group, stranger } = await groupWithMember();

    expect(await planNight(db, group.id, stranger.id)).toEqual({
      ok: false,
      error: "not_found",
    });
  });

  it("hides a Night from someone outside its Group", async () => {
    const { group, organizer, stranger } = await groupWithMember();
    const planned = await planNight(db, group.id, organizer.id);
    if (!planned.ok) throw new Error("expected a Night");

    expect(await getNight(db, planned.id, stranger.id)).toBeNull();
  });

  it("lets only the organizer start generation", async () => {
    const { group, organizer, member, stranger } = await groupWithMember();
    const planned = await planNight(db, group.id, organizer.id);
    if (!planned.ok) throw new Error("expected a Night");

    expect(await startGeneration(db, planned.id, stranger.id, deps)).toEqual({
      ok: false,
      error: "not_found",
    });
    expect(await startGeneration(db, planned.id, member.id, deps)).toEqual({
      ok: false,
      error: "forbidden",
    });
    expect(await startGeneration(db, planned.id, organizer.id, deps)).toEqual({
      ok: true,
      state: "generating",
    });
  });
});
