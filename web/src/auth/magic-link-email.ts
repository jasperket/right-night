import type { Email } from "@/email/mailer";

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function magicLinkEmail(to: string, url: string): Email {
  return {
    to,
    subject: "Your Right Night sign-in link",
    text: `Sign in to Right Night:\n\n${url}\n\nThe link works once and expires in 15 minutes. If you didn't ask for it, ignore this email.`,
    html: `<p>Sign in to Right Night:</p><p><a href="${escape(url)}">Sign in</a></p><p>The link works once and expires in 15 minutes. If you didn't ask for it, ignore this email.</p>`,
  };
}
