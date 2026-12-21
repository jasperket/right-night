import { createTransport } from "nodemailer";
import type { Env } from "@/config/env";

export type Email = { to: string; subject: string; text: string; html: string };
export type SendEmail = (email: Email) => Promise<void>;

// SMTP for every environment: Mailpit in dev, Amazon SES's SMTP endpoint in prod.
export function smtpMailer(
  env: Pick<Env, "SMTP_HOST" | "SMTP_PORT" | "SMTP_USER" | "SMTP_PASS" | "EMAIL_FROM">,
): SendEmail {
  const transport = createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    // With credentials (SES in prod), refuse to send them unless STARTTLS succeeds.
    requireTLS: Boolean(env.SMTP_USER) && env.SMTP_PORT !== 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
  return async (email) => {
    await transport.sendMail({ from: env.EMAIL_FROM, ...email });
  };
}
