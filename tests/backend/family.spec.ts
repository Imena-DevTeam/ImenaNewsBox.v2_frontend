import { expect, test, type Page } from "@playwright/test";
import { env } from "./env";
import { invitationLink, loginCode } from "./mail";

/**
 * The family's way in, against the real backend: the seeded administrator
 * signs in with a password and an emailed code, invites a member, and the
 * member follows the emailed link, signs in with their own code and reads
 * the site. Nothing here is a stand-in: every code and link is the one the
 * backend sent.
 */
/* Unique per run, so the suite can be run again against the same database.
   example.com, not .test: the backend refuses special-use domains. */
const run = Date.now().toString(36);
const member = {
  name: `Test Member ${run}`,
  familyName: `e2e-member-${run}`,
  email: `member-${run}@example.com`,
};

async function typeCode(page: Page, email: string, since: number) {
  await expect(page).toHaveURL(/\/verify/, { timeout: 60_000 });
  const code = await loginCode(email, since);
  await page.getByLabel("Digit 1").click();
  await page.keyboard.type(code);
  await page.waitForURL((url) => !url.pathname.startsWith("/verify"), {
    timeout: 60_000,
  });
}

/* One journey, because the backend sends a person one code a minute: a
   second administrator login straight after the first would be refused. */
test("an administrator invites a member, who follows the link and signs in", async ({
  page,
}) => {
  let since = Date.now();
  await page.goto("/admin/login");
  await page.getByLabel("Name").fill(env.adminName);
  await page.getByPlaceholder("Enter password").fill(env.adminPassword);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await typeCode(page, env.adminEmail, since);

  /* Everybody lands on the dashboard; the admin door is in the rail. */
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin$/);
  /* The sample activity is fixture mode's; a real register has none. */
  await expect(page.getByText("Recent activity")).toHaveCount(0);

  since = Date.now();
  await page.goto("/admin/members/new");
  await page.getByLabel("Name", { exact: true }).fill(member.name);
  await page.getByLabel("Family name").fill(member.familyName);
  await page.getByLabel("Email address").fill(member.email);
  await page.getByRole("button", { name: "Send the invitation" }).click();
  const link = await invitationLink(member.email, since);

  /* The member's own browser. */
  await page.context().clearCookies();
  await page.goto(link);
  await expect(page.getByText(member.familyName).first()).toBeVisible({
    timeout: 30_000,
  });
  await page.getByRole("button", { name: "Go to login" }).click();
  await expect(page).toHaveURL(/\/login\?/);
  await expect(page.getByLabel("Name")).toHaveValue(member.familyName);

  since = Date.now();
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await typeCode(page, member.email, since);
  await expect(page).toHaveURL(/\/dashboard/);

  /* The profile is the account the backend holds. */
  await page.goto("/profile");
  await expect(page.getByText(member.familyName).first()).toBeVisible();

  /* No documents are shared on a fresh backend, and the page says so
     rather than showing the samples. */
  await page.goto("/resources");
  await expect(
    page.getByText("No documents have been shared yet."),
  ).toBeVisible();
});
