import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins";
import { getEnv } from "@/config/env";
import { getDb } from "@/db";
import * as schema from "@/db/schema";
import { smtpMailer } from "@/email/mailer";
import { magicLinkEmail } from "./magic-link-email";

// Passwordless sign-in by email magic link (ADR 0003).
function createAuth() {
  const env = getEnv();
  const sendEmail = smtpMailer(env);
  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb().db, {
      provider: "pg",
      usePlural: true,
      schema: {
        users: schema.users,
        sessions: schema.sessions,
        accounts: schema.accounts,
        verifications: schema.verifications,
      },
    }),
    telemetry: { enabled: false },
    plugins: [
      magicLink({
        expiresIn: 15 * 60,
        sendMagicLink: async ({ email, url }) => {
          await sendEmail(magicLinkEmail(email, url));
        },
      }),
      // Lets server actions set the session cookie; must stay last.
      nextCookies(),
    ],
  });
}

let instance: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  instance ??= createAuth();
  return instance;
}
