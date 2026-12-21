import { randomUUID } from "node:crypto";
import type { Db } from "@/db/client";
import { users } from "@/db/schema";

// Stands in for Better Auth creating a user after a magic-link sign-in.
export async function createUser(db: Db, name: string) {
  const id = randomUUID();
  await db
    .insert(users)
    .values({ id, name, email: `${name.toLowerCase()}-${id}@example.com`, emailVerified: true });
  return { id, name };
}
