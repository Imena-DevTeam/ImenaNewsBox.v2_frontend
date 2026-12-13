import { expect, test } from "@playwright/test";
import { memberLogin } from "./helpers";

/* Fixture mode: Ngabe is the sample social media manager, the blog is the
   sample posts, and nothing is stored. Drafts are real: they live in the
   browser either way. */
test.describe("the studio's posts", () => {
  test("a draft is kept on this device, listed, and opened again", async ({
    page,
  }) => {
    await memberLogin(page, "Ngabe");
    await page.goto("/studio/posts/new");

    await page.getByLabel("Title").fill("Half a story");
    await page.getByLabel("The post").fill("It began at the river.");
    await page.getByRole("button", { name: "Save as draft" }).click();

    await expect(page.getByText("Saved on this device.")).toBeVisible();
    await expect(page).toHaveURL(/\/studio\/posts\/new\?draft=/);

    await page.goto("/studio/posts");
    await expect(
      page.getByText("Draft on this device", { exact: true }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Half a story" }).click();

    /* A first compile in dev can outlast the default wait. */
    await expect(page.getByLabel("Title")).toHaveValue("Half a story", {
      timeout: 60_000,
    });
    await expect(page.getByLabel("The post")).toHaveValue(
      "It began at the river.",
    );
  });

  test("a published post opens with its words, and previews as the blog draws it", async ({
    page,
  }) => {
    await memberLogin(page, "Ngabe");
    await page.goto("/studio/posts/the-fraternal-cup/edit");

    await expect(page.getByLabel("Title")).toHaveValue(/The Fraternal Cup/, {
      timeout: 60_000,
    });
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Nothing has changed.")).toBeVisible();

    await page.getByRole("button", { name: "Preview" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: /The Fraternal Cup/ }),
    ).toBeVisible();
  });
});
