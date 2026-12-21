import { describe, expect, it } from "vitest";
import { safeReturnPath } from "./return-path";

describe("safeReturnPath", () => {
  it("keeps a path on this site", () => {
    expect(safeReturnPath("/invites/abc?x=1")).toBe("/invites/abc?x=1");
  });

  it.each([
    ["another site", "https://evil.example/"],
    ["a protocol-relative URL", "//evil.example/"],
    ["a backslash trick", "/\\evil.example/"],
    ["a tab that URL parsing strips", "/\t/evil.example/"],
    ["a newline that URL parsing strips", "/\n/evil.example/"],
    ["a missing value", undefined],
  ])("falls back for %s", (_, next) => {
    expect(safeReturnPath(next)).toBe("/");
  });
});
