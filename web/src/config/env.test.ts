import { describe, expect, it } from "vitest";
import { parseEnv } from "./env";

const valid = {
  DATABASE_URL: "postgres://rightnight:secret@localhost:5432/rightnight",
  N8N_SIGNING_SECRET: "a-shared-secret-of-at-least-32-chars",
  N8N_WEBHOOK_BASE_URL: "http://localhost:5678/webhook",
  APP_BASE_URL: "http://localhost:3000",
  BETTER_AUTH_SECRET: "an-auth-secret-of-at-least-32-chars!",
  BETTER_AUTH_URL: "http://localhost:3000",
  SMTP_HOST: "localhost",
  SMTP_PORT: "1025",
  EMAIL_FROM: "Right Night <hello@rightnight.test>",
};

describe("parseEnv", () => {
  it("accepts a complete environment", () => {
    expect(parseEnv(valid)).toEqual({ ...valid, SMTP_PORT: 1025 });
  });

  it("accepts SMTP credentials when the server needs them", () => {
    expect(parseEnv({ ...valid, SMTP_USER: "user", SMTP_PASS: "pass" })).toMatchObject({
      SMTP_USER: "user",
      SMTP_PASS: "pass",
    });
  });

  it("rejects an auth secret shorter than 32 characters", () => {
    expect(() => parseEnv({ ...valid, BETTER_AUTH_SECRET: "short" })).toThrow(
      /BETTER_AUTH_SECRET/,
    );
  });

  it.each(["SMTP_HOST", "SMTP_PORT", "EMAIL_FROM"])("rejects a missing %s", (name) => {
    expect(() => parseEnv({ ...valid, [name]: undefined })).toThrow(new RegExp(name));
  });

  it("rejects a missing DATABASE_URL with a message naming it", () => {
    expect(() => parseEnv({ ...valid, DATABASE_URL: undefined })).toThrow(
      /DATABASE_URL/,
    );
  });

  it("rejects a non-postgres DATABASE_URL", () => {
    expect(() =>
      parseEnv({ ...valid, DATABASE_URL: "mysql://localhost/db" }),
    ).toThrow(/DATABASE_URL/);
  });

  it("rejects a signing secret shorter than 32 characters", () => {
    expect(() => parseEnv({ ...valid, N8N_SIGNING_SECRET: "short" })).toThrow(
      /N8N_SIGNING_SECRET/,
    );
  });

  it.each(["N8N_WEBHOOK_BASE_URL", "APP_BASE_URL", "BETTER_AUTH_URL"])(
    "rejects a %s that is not a URL",
    (name) => {
      expect(() => parseEnv({ ...valid, [name]: "not a url" })).toThrow(
        new RegExp(name),
      );
    },
  );
});
