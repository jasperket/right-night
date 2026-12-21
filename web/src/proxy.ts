import { NextResponse, type NextRequest } from "next/server";
import { getAuth } from "@/auth";
import { getDb } from "@/db";
import { getMemberRole } from "@/groups/service";
import { isNightMember } from "@/nights/service";

// Answers 404 to a signed-in non-member before a Group or Night page starts streaming: with
// Cache Components, a notFound() inside the page comes after the 200 is sent. Pages and
// services still check membership themselves; this only gets the status code right.
export async function proxy(request: NextRequest) {
  const [, kind, id] = request.nextUrl.pathname.split("/");
  const session = await getAuth().api.getSession({ headers: request.headers });
  if (!session) return NextResponse.next(); // the page sends them to sign in

  const { db } = getDb();
  const isMember =
    kind === "groups"
      ? (await getMemberRole(db, id, session.user.id)) !== null
      : await isNightMember(db, id, session.user.id);
  if (isMember) return NextResponse.next();
  return NextResponse.rewrite(new URL("/not-found", request.url), { status: 404 });
}

export const config = {
  matcher: ["/groups/((?!new$)[^/]+)", "/nights/:id"],
};
