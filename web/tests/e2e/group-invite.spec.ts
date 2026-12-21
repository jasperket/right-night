import { expect, test } from "@playwright/test";
import { createGroup, magicLinkFor, signIn, uniqueEmail } from "./sign-in";

test("organizer creates a Group and a friend joins through the invite link", async ({
  page,
  browser,
}) => {
  await signIn(page, "Ana");
  await createGroup(page, "Friday crew");
  await page.getByRole("button", { name: "Copy invite link" }).click();
  const inviteLink = await page.getByLabel("Invite link").inputValue();

  const friend = await (await browser.newContext()).newPage();
  await friend.goto(inviteLink);
  await expect(friend.getByRole("heading", { name: "Join Friday crew" })).toBeVisible();
  const email = uniqueEmail("Ben");
  await friend.getByLabel("Your name").fill("Ben");
  await friend.getByLabel("Email").fill(email);
  await friend.getByRole("button", { name: "Email me a link to join" }).click();
  await expect(friend.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await friend.goto(await magicLinkFor(email));
  await friend.getByRole("button", { name: "Join Friday crew" }).click();

  await expect(friend.getByRole("heading", { name: "Friday crew" })).toBeVisible();
  const members = friend.getByRole("list", { name: "Members" });
  await expect(members).toContainText("Ana");
  await expect(members).toContainText("Ben");
  // Members can't plan Nights or invite; that's the organizer's job.
  await expect(friend.getByRole("button", { name: "Plan a Night" })).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole("list", { name: "Members" })).toContainText("Ben");
});

test("an unknown invite link explains itself", async ({ page }) => {
  await page.goto("/invites/not-a-real-token");
  await expect(
    page.getByRole("heading", { name: "This invite link doesn't work" }),
  ).toBeVisible();
});

test("a Group is not found for someone outside it", async ({ page, browser }) => {
  await signIn(page, "Ana");
  await createGroup(page, "Private crew");
  const groupUrl = page.url();

  const stranger = await (await browser.newContext()).newPage();
  await signIn(stranger, "Sam");
  const response = await stranger.goto(groupUrl);

  expect(response?.status()).toBe(404);
});
