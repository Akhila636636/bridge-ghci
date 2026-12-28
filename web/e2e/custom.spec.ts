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

test("a mode can be sent as a file and added from one", async ({ page }) => {
  await page.goto("/custom");
  await page.getByLabel("Name this mode").fill("Class 4");
  await page.getByRole("button", { name: "Save this mode" }).click();
  const download = page.waitForEvent("download");
  await page.locator(".custom-saved").getByRole("button", { name: "Send this mode (file)" }).click();
  const file = await download;
  const path = await file.path();
  await page.locator(".custom-saved").getByRole("button", { name: "Delete" }).click();
  await page.getByLabel("Add a mode from a file").setInputFiles(path!).catch(async () => {
    await page.locator("#mode-file").setInputFiles(path!);
  });
  await expect(page.getByRole("status")).toContainText("Added “Class 4”");
  await page.locator("#mode-file").setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from("{}") });
  await expect(page.getByRole("status")).toContainText("not a Bridge mode");
});
