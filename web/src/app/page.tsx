import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "@/auth/session";
import { getDb } from "@/db";
import { listGroups } from "@/groups/service";
import { buttonClass, linkClass } from "./ui";

async function YourGroups() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Link href="/sign-in" className={buttonClass}>
        Sign in to start
      </Link>
    );
  }
  const groups = await listGroups(getDb().db, user.id);
  return (
    <section className="flex w-full max-w-md flex-col items-center gap-4">
      {groups.length > 0 && (
        <ul aria-label="Your Groups" className="flex flex-col gap-1">
          {groups.map((group) => (
            <li key={group.id}>
              <Link href={`/groups/${group.id}`} className={linkClass}>
                {group.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link href="/groups/new" className={buttonClass}>
        Create a Group
      </Link>
    </section>
  );
}

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
        Right Night
      </h1>
      <p className="text-lg text-zinc-600 dark:text-zinc-400">
        Find the right night, together.
      </p>
      <p className="max-w-md text-sm text-zinc-500">
        Date night or squad night, decided.
      </p>
      <Suspense fallback={null}>
        <YourGroups />
      </Suspense>
    </main>
  );
}
