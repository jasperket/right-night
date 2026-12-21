import Link from "next/link";
import { getCurrentUser } from "@/auth/session";
import { linkClass } from "./ui";
import { signOut } from "./sign-in/actions";

// Reads the session, so the layout renders it behind a Suspense boundary.
export async function SiteHeader() {
  const user = await getCurrentUser();
  return (
    <header className="flex items-center justify-between gap-4 border-b border-zinc-200 px-4 py-3 text-sm dark:border-zinc-800">
      <Link href="/" className="font-semibold">
        Right Night
      </Link>
      {user ? (
        <form action={signOut} className="flex items-center gap-3">
          <span className="text-zinc-600 dark:text-zinc-400">{user.name || user.email}</span>
          <button type="submit" className={linkClass}>
            Sign out
          </button>
        </form>
      ) : (
        <Link href="/sign-in" className={linkClass}>
          Sign in
        </Link>
      )}
    </header>
  );
}
