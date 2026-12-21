import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";

const mailpit = process.env.MAILPIT_URL ?? "http://localhost:8025";

// A fresh address per test, so parallel tests never read each other's mail.
export const uniqueEmail = (name: string) =>
  `${name.toLowerCase()}-${randomUUID()}@example.com`;

// The magic link in the newest email Mailpit caught for `email`.
export async function magicLinkFor(email: string): Promise<string> {
  let link: string | undefined;
  await expect
    .poll(
      async () => {
        const search = await fetch(
          `${mailpit}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`,
        ).then((res) => res.json() as Promise<{ messages: { ID: string }[] }>);
        const newest = search.messages[0];
        if (!newest) return undefined;
        const message = await fetch(`${mailpit}/api/v1/message/${newest.ID}`).then(
          (res) => res.json() as Promise<{ Text: string }>,
        );
        link = message.Text.match(/https?:\/\/\S+\/api\/auth\/magic-link\/verify\S+/)?.[0];
        return link;
      },
      { message: `magic link for ${email}`, timeout: 10_000 },
    )
    .toBeTruthy();
  return link!;
}

// Signs in through the UI: name + email, then opens the emailed magic link.
export async function signIn(page: Page, name: string, email = uniqueEmail(name)) {
  await page.goto("/sign-in");
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.goto(await magicLinkFor(email));
  return email;
}

export async function createGroup(page: Page, name: string) {
  await page.goto("/groups/new");
  await page.getByLabel("Group name").fill(name);
  await page.getByRole("button", { name: "Create Group" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
}
