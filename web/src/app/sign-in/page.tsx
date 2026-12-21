import { Suspense } from "react";
import { safeReturnPath } from "@/auth/return-path";
import { buttonClass, inputClass } from "../ui";
import { requestSignIn } from "./actions";

const errors: Record<string, string> = {
  invalid: "Enter your name and a valid email address.",
  link: "That sign-in link has expired or was already used. Ask for a new one.",
  throttled: "Too many sign-in emails for now. Check your inbox, or try again in 15 minutes.",
};

async function SignInForm({ searchParams }: PageProps<"/sign-in">) {
  const { next, error } = await searchParams;
  const message = typeof error === "string" ? errors[error] : undefined;
  return (
    <form action={requestSignIn} className="flex flex-col gap-4">
      {message && (
        <p role="alert" className="text-red-700 dark:text-red-400">
          {message}
        </p>
      )}
      <input type="hidden" name="next" value={safeReturnPath(next)} />
      <label className="flex flex-col gap-1">
        Your name
        <input name="name" required maxLength={80} autoComplete="name" className={inputClass} />
      </label>
      <label className="flex flex-col gap-1">
        Email
        <input name="email" type="email" required autoComplete="email" className={inputClass} />
      </label>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        We&apos;ll email you a link to sign in. No password needed.
      </p>
      <button type="submit" className={`${buttonClass} self-start`}>
        Email me a sign-in link
      </button>
    </form>
  );
}

export default function SignInPage(props: PageProps<"/sign-in">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">Sign in</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <SignInForm {...props} />
      </Suspense>
    </main>
  );
}
