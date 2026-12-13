import { expect, test } from "@playwright/test";
import { memberLogin } from "./helpers";

/* Fixture mode: the sample documents, which all open the one sample PDF,
   and nothing is stored. */
test.describe("the studio's documents", () => {
  test("lists the archive, and an upload reports that nothing was stored", async ({
    page,
  }) => {
    await memberLogin(page, "Ngabe");
    await page.goto("/studio/resources");
    await expect(
      page.getByText("10 documents in the family archive"),
    ).toBeVisible({ timeout: 60_000 });

    await page.getByRole("link", { name: "Upload a document" }).click();
    await page.getByLabel("Title").fill("The family charter");
    await page.locator('input[type="file"]').setInputFiles({
      name: "charter.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.7\n%%EOF\n"),
    });
    await page.getByRole("button", { name: "Upload the document" }).click();

    await expect(
      page.getByText("This is a sample document, so nothing was stored."),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/studio\/resources$/);
  });

  test("a member cannot reach the studio's documents", async ({ page }) => {
    await memberLogin(page, "Aganze");
    await page.goto("/studio/resources");
    await expect(page).toHaveURL(/\/dashboard/);
  });
});
