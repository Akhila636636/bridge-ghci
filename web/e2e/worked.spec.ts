import { expect, test } from "@playwright/test";

test("the reader shows a teacher's worked example in both languages", async ({ page }) => {
  await page.goto("/read/sound");
  const example = page.locator("#worked-x1");
  await expect(example).toContainText("686 metres");
  await expect(example).toContainText("The wall is 343 metres away.");
});

test("Access offers a DAISY book and lists the worked example", async ({ page }) => {
  await page.goto("/access/sound");
  await page.locator("summary", { hasText: "Save this chapter" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Book for a reader (DAISY)" }).click();
  expect((await download).suggestedFilename()).toBe("sound.daisy.zip");
  await expect(page.locator("#ear-x1")).toContainText("The wall is 343 metres away.");
});
