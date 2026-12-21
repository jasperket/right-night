import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { getCurrentUser } from "@/auth/session";
import { getDb } from "@/db";
import { findInvite } from "@/groups/service";
import { buttonClass, inputClass, linkClass } from "../../ui";
import { joinAsCurrentUser, requestJoin } from "./actions";

const errors: Record<string, string> = {
  invalid: "Enter your name and a valid email address.",
  link: "That sign-in link has expired or was already used. Ask for a new one below.",
  throttled: "Too many sign-in emails for now. Check your inbox, or try again in 15 minutes.",
};

async function JoinView({ params, searchParams }: PageProps<"/invites/[token]">) {
  const { token } = await params;
  const { error } = await searchParams;
  await connection(); // the invite's expiry is checked against the request time
  const invite = await findInvite(getDb().db, token, new Date());

  if (invite.status !== "usable") {
    return (
      <>
        <h1 className="text-3xl font-semibold tracking-tight">
          {invite.status === "expired" ? "This invite link has expired" : "This invite link doesn't work"}
        </h1>
        <p>
          {invite.status === "expired"
            ? "Invite links last 7 days. Ask the organizer to copy a new one for you."
            : "Check that you copied the whole link, or ask the organizer for a new one."}
        </p>
        <Link href="/" className={linkClass}>
          Go to Right Night
        </Link>
      </>
    );
  }

  const user = await getCurrentUser();
  const message = typeof error === "string" ? errors[error] : undefined;
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Join {invite.groupName}</h1>
      {user ? (
        <form action={joinAsCurrentUser.bind(null, token)} className="flex flex-col gap-4">
          <p>You&apos;re signed in as {user.name || user.email}.</p>
          <button type="submit" className={`${buttonClass} self-start`}>
            Join {invite.groupName}
          </button>
        </form>
      ) : (
        <form action={requestJoin.bind(null, token)} className="flex flex-col gap-4">
          {message && (
            <p role="alert" className="text-red-700 dark:text-red-400">
              {message}
            </p>
          )}
          <label className="flex flex-col gap-1">
            Your name
            <input name="name" required maxLength={80} autoComplete="name" className={inputClass} />
          </label>
          <label className="flex flex-col gap-1">
            Email
            <input name="email" type="email" required autoComplete="email" className={inputClass} />
          </label>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            We&apos;ll email you a link to confirm. No password needed.
          </p>
          <button type="submit" className={`${buttonClass} self-start`}>
            Email me a link to join
          </button>
        </form>
      )}
    </>
  );
}

export default function InvitePage(props: PageProps<"/invites/[token]">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-12">
      <Suspense fallback={<p>Loading…</p>}>
        <JoinView {...props} />
      </Suspense>
    </main>
  );
}
