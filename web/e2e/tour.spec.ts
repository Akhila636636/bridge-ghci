import { expect, test } from "@playwright/test";
import { expectAccessible, watchErrors } from "./helpers";

test.use({ storageState: { cookies: [], origins: [] } });

test("the tour opens on a first visit, walks every page and can be run again", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  const tour = page.getByRole("dialog", { name: "Welcome to Bridge" });
  await expect(tour).toBeVisible();
  await expectAccessible(page);
  for (let i = 1; i < 9; i++) await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("heading", { name: "You are ready" })).toBeVisible();
  await page.getByRole("button", { name: "Finish" }).click();
  await page.reload();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Tour", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Bridge" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("every language is offered, and changing it applies to the whole site", async ({ page }) => {
  await page.goto("/");
  const picker = page.locator("#top-language");
  await expect(picker.locator("option")).toHaveCount(22);
  await picker.selectOption("ml");
  await page.goto("/read/sound");
  await expect(page.getByText("Malayalam is not ready for this chapter yet")).toBeVisible();
  await page.goto("/");
  await expect(page.locator("#top-language")).toHaveValue("ml");
});
