import { expect, test } from "@playwright/test";
import { memberLogin } from "./helpers";

/* Fixture mode: the published sample posts, newest first. */
test.describe("the family blog", () => {
  test("the list filters by category, and a story opens with its words", async ({
    page,
  }) => {
    await memberLogin(page, "Aganze");
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto("/blogs");

    const categories = page.getByRole("group", { name: "Categories" });
    await categories.getByRole("button", { name: "Activities" }).click();
    const cards = page.getByRole("article");
    await expect(cards).not.toHaveCount(0);
    for (const tag of await cards.getByText(/^Activities$/).all()) {
      await expect(tag).toBeVisible();
    }

    await page
      .getByRole("link", { name: /The Fraternal Cup/ })
      .first()
      .click();
    /* A first compile in dev can outlast the default wait. */
    await expect(page).toHaveURL(/\/blogs\/the-fraternal-cup$/, {
      timeout: 60_000,
    });
    await expect(
      page.getByRole("heading", { level: 1, name: /The Fraternal Cup/ }),
    ).toBeVisible();
    await expect(page.getByText(/^Sample story\./)).toBeVisible();
  });

  test("a reader likes a story and joins its conversation", async ({
    page,
  }) => {
    await memberLogin(page, "Aganze");
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto("/blogs/the-fraternal-cup");

    const like = page.getByRole("button", { name: /Like this story/ });
    await expect(like).toHaveAttribute("aria-pressed", "false", {
      timeout: 60_000,
    });
    const before = Number(await like.innerText());
    await like.click();
    await expect(like).toHaveAttribute("aria-pressed", "true");
    await expect(like).toHaveText(String(before + 1));

    const heading = page.getByRole("heading", { name: /^Comments \(/ });
    const count = Number(/\((\d+)\)/.exec(await heading.innerText())![1]);
    await page.getByLabel(/Add a comment/).fill("What a match that was.");
    await page.getByRole("button", { name: "Post comment" }).click();
    await expect(page.getByText("What a match that was.")).toBeVisible();
    await expect(heading).toHaveText(`Comments (${count + 1})`);
  });

  test("the dashboard leads with the newest story", async ({ page }) => {
    await memberLogin(page, "Aganze");
    await expect(page).toHaveURL(/\/dashboard/);
    await page.getByRole("link", { name: "View Blog" }).click();
    await expect(page).toHaveURL(/\/blogs\/a-heart-warming-family-reunion$/, {
      timeout: 60_000,
    });
  });

  test("a story nobody wrote is not found", async ({ page }) => {
    await memberLogin(page, "Aganze");
    await expect(page).toHaveURL(/\/dashboard/);
    /* The page streams behind its loading screen, so the status is sent
       before the story is looked for: the answer is on the page, not in it. */
    await page.goto("/blogs/nobody-wrote-this");
    await expect(
      page.getByRole("heading", { name: /page missing/i }),
    ).toBeVisible();
  });
});
