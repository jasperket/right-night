import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db";
import { createGroup, getGroup } from "@/groups/service";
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

  it("is not found for an id that is not a Group", async () => {
    const ana = await createUser(db, "Ana");

    expect(await getGroup(db, "not-a-group", ana.id)).toBeNull();
  });
});
