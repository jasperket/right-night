import { describe, expect, it } from "vitest";
import { can, inviteExpiresAt, isInviteUsable } from "./group";

describe("Invite expiry", () => {
  const created = new Date("2026-12-01T10:00:00Z");

  it("expires 7 days after it is created", () => {
    expect(inviteExpiresAt(created)).toEqual(new Date("2026-12-08T10:00:00Z"));
  });

  it("can be used before it expires", () => {
    const invite = { expiresAt: new Date("2026-12-08T10:00:00Z") };
    expect(isInviteUsable(invite, new Date("2026-12-08T09:59:59Z"))).toBe(true);
  });

  it("cannot be used once it expires", () => {
    const invite = { expiresAt: new Date("2026-12-08T10:00:00Z") };
    expect(isInviteUsable(invite, new Date("2026-12-08T10:00:00Z"))).toBe(false);
    expect(isInviteUsable(invite, new Date("2026-12-09T00:00:00Z"))).toBe(false);
  });
});

describe("Member roles", () => {
  it.each(["plan_night", "generate_proposals", "invite_members"] as const)(
    "lets the organizer %s",
    (action) => {
      expect(can("organizer", action)).toBe(true);
    },
  );

  it.each(["plan_night", "generate_proposals", "invite_members"] as const)(
    "does not let a member %s",
    (action) => {
      expect(can("member", action)).toBe(false);
    },
  );
});
