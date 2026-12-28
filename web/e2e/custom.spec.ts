import { expect, test } from "@playwright/test";

test("a mode is saved on this device, applied to the reader, and kept after a reload", async ({ page }) => {
  await page.goto("/custom");
  await page.getByLabel("Name this mode").fill("Evening class");
  await page.getByRole("radio", { name: "As in the book" }).check();
  await page.getByRole("button", { name: "Save this mode" }).click();
  await expect(page.getByRole("status")).toContainText("Saved “Evening class”");

  await page.getByRole("button", { name: "Use in the reader" }).click();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bridge.v1") ?? "{}"));
  expect(stored.level).toBe("original");

  await page.reload();
  await expect(page.locator(".custom-saved").getByText("Evening class", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("button", { name: "Use in the reader" })).toHaveCount(0);
});
