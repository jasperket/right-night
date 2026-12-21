import { Suspense } from "react";
import { requireUser } from "@/auth/session";
import { buttonClass, inputClass } from "../../ui";
import { createGroupAction } from "../actions";

async function NewGroupForm({ searchParams }: PageProps<"/groups/new">) {
  await requireUser("/groups/new");
  const { error } = await searchParams;
  return (
    <form action={createGroupAction} className="flex flex-col gap-4">
      {error && (
        <p role="alert" className="text-red-700 dark:text-red-400">
          Give your Group a name.
        </p>
      )}
      <label className="flex flex-col gap-1">
        Group name
        <input
          name="name"
          required
          maxLength={80}
          placeholder="Friday crew"
          className={inputClass}
        />
      </label>
      <button type="submit" className={`${buttonClass} self-start`}>
        Create Group
      </button>
    </form>
  );
}

export default function NewGroupPage(props: PageProps<"/groups/new">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">Create a Group</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <NewGroupForm {...props} />
      </Suspense>
    </main>
  );
}
