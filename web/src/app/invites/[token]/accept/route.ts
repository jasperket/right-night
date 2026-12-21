import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { getAuth } from "@/auth";
import { getDb } from "@/db";
import { acceptInvite } from "@/groups/service";

// Where an invitee's magic link lands once it has signed them in: join, then go to the Group.
// Joining twice changes nothing, so a repeated visit is harmless.
export async function GET(request: Request, ctx: RouteContext<"/invites/[token]/accept">) {
  const { token } = await ctx.params;
  const invitePath = `/invites/${encodeURIComponent(token)}`;
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) return NextResponse.redirect(new URL(invitePath, request.url));

  const joined = await acceptInvite(getDb().db, token, session.user.id, new Date());
  const target = joined.status === "joined" ? `/groups/${joined.groupId}` : invitePath;
  return NextResponse.redirect(new URL(target, request.url));
}
