// Group rules: Invite expiry. See CONTEXT.md and ADR 0003.

const INVITE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

export function inviteExpiresAt(createdAt: Date): Date {
  return new Date(createdAt.getTime() + INVITE_LIFETIME_MS);
}

export function isInviteUsable(invite: { expiresAt: Date }, now: Date): boolean {
  return now.getTime() < invite.expiresAt.getTime();
}
