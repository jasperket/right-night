import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/auth/session";
import { getDb } from "@/db";
import { can } from "@/domain/group";
import { getGroup } from "@/groups/service";
import { listNights } from "@/nights/service";
import { buttonClass, linkClass } from "../../ui";
import { inviteLinkAction, planNightAction } from "../actions";
import { InviteLink } from "./invite-link";

async function GroupView({ params }: PageProps<"/groups/[id]">) {
  const { id } = await params;
  const user = await requireUser(`/groups/${id}`);
  const { db } = getDb();
  const group = await getGroup(db, id, user.id);
  if (!group) notFound();
  const nights = (await listNights(db, group.id, user.id)) ?? [];

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{group.name}</h1>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Members</h2>
        <ul aria-label="Members" className="flex flex-col gap-1">
          {group.members.map((member) => (
            <li key={member.userId}>
              {member.name}
              {member.role === "organizer" && (
                <span className="text-sm text-zinc-600 dark:text-zinc-400"> · organizer</span>
              )}
            </li>
          ))}
        </ul>
        {can(group.role, "invite_members") && (
          <InviteLink getLink={inviteLinkAction.bind(null, group.id)} />
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Nights</h2>
        {nights.length === 0 ? (
          <p className="text-zinc-600 dark:text-zinc-400">No Nights yet.</p>
        ) : (
          <ul aria-label="Nights" className="flex flex-col gap-1">
            {nights.map((night) => (
              <li key={night.id}>
                <Link href={`/nights/${night.id}`} className={linkClass}>
                  Night of {night.createdAt.toISOString().slice(0, 10)}
                </Link>{" "}
                <span className="text-sm text-zinc-600 dark:text-zinc-400">· {night.status}</span>
              </li>
            ))}
          </ul>
        )}
        {can(group.role, "plan_night") && (
          <form action={planNightAction.bind(null, group.id)}>
            <button type="submit" className={buttonClass}>
              Plan a Night
            </button>
          </form>
        )}
      </section>
    </>
  );
}

export default function GroupPage(props: PageProps<"/groups/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-12">
      <Suspense fallback={<p>Loading…</p>}>
        <GroupView {...props} />
      </Suspense>
    </main>
  );
}
