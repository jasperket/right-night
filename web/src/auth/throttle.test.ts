import { describe, expect, it } from "vitest";
import { createThrottle } from "./throttle";

const minute = 60_000;

describe("createThrottle", () => {
  it("allows up to the limit within the window, then refuses", () => {
    const throttle = createThrottle({ limit: 3, windowMs: 15 * minute });
    const now = new Date("2026-12-21T10:00:00Z").getTime();

    expect([1, 2, 3, 4].map((i) => throttle.take("ana@example.com", now + i))).toEqual([
      true,
      true,
      true,
      false,
    ]);
  });

  it("counts each key separately", () => {
    const throttle = createThrottle({ limit: 1, windowMs: 15 * minute });
    const now = Date.now();

    expect(throttle.take("ana@example.com", now)).toBe(true);
    expect(throttle.take("ben@example.com", now)).toBe(true);
    expect(throttle.take("ana@example.com", now)).toBe(false);
  });

  it("allows again once the earliest attempt leaves the window", () => {
    const throttle = createThrottle({ limit: 1, windowMs: 15 * minute });
    const now = new Date("2026-12-21T10:00:00Z").getTime();

    throttle.take("ana@example.com", now);

    expect(throttle.take("ana@example.com", now + 15 * minute - 1)).toBe(false);
    expect(throttle.take("ana@example.com", now + 15 * minute)).toBe(true);
  });
});
