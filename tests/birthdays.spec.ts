import { expect, test } from "@playwright/test";
import { memberLogin } from "./helpers";

/* Fixture mode: the sample register, and the sample session's own wishes. */
test.describe("birthdays and wishes", () => {
  test("the page shows the months, and the wishes received and sent", async ({
    page,
  }) => {
    await memberLogin(page, "Aganze");
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto("/birthdays");

    await expect(
      page.getByRole("heading", { name: "Birthdays by month" }),
    ).toBeVisible();
    await expect(
      page.getByRole("group", { name: "Month" }).getByRole("button"),
    ).toHaveCount(12);
    await expect(
      page.getByRole("heading", { name: "Wishes for you" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Wishes you sent" }),
    ).toBeVisible();
  });

  test("the dashboard panel leads to the birthdays page", async ({ page }) => {
    await memberLogin(page, "Aganze");
    await expect(page).toHaveURL(/\/dashboard/);
    await page.getByRole("link", { name: "View all birthdays" }).click();
    await expect(page).toHaveURL(/\/birthdays/);
  });
});
