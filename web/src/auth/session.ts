import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/auth";

export async function getCurrentUser() {
  const session = await getAuth().api.getSession({ headers: await headers() });
  return session?.user ?? null;
}

// The signed-in user; anyone else is sent to sign in and brought back to `returnTo`.
export async function requireUser(returnTo: string) {
  const user = await getCurrentUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
  return user;
}
