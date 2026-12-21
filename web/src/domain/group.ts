// Group rules: Member roles and Invite expiry. See CONTEXT.md and ADR 0003.

export type MemberRole = "organizer" | "member";

export type GroupAction = "plan_night" | "generate_proposals" | "invite_members";

const allowed: Record<MemberRole, ReadonlySet<GroupAction>> = {
  organizer: new Set(["plan_night", "generate_proposals", "invite_members"]),
  member: new Set(),
};

export function can(role: MemberRole, action: GroupAction): boolean {
  return allowed[role].has(action);
}

const INVITE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

export function inviteExpiresAt(createdAt: Date): Date {
  return new Date(createdAt.getTime() + INVITE_LIFETIME_MS);
}

export function isInviteUsable(invite: { expiresAt: Date }, now: Date): boolean {
  return now.getTime() < invite.expiresAt.getTime();
}
