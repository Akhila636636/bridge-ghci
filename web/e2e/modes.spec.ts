import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, expectNoSidewaysScroll, fakeMicrophone, say, watchErrors } from "./helpers";

async function command(page: Page, text: string) {
  await page.getByRole("button", { name: "Speak", exact: true }).click();
  await say(page, text);
}

test("Access moves by figure, table and question, keeps bookmarks and saves a book", async ({ page }) => {
  await fakeMicrophone(page);
  await page.goto("/access/sound");
  const said = page.locator(".player-say");
  await command(page, "next figure");
  await expect(said).toContainText("Figure.");
  await command(page, "explain this figure");
  await expect(said).toContainText("tuning fork stands");
  await command(page, "read the table");
  await expect(said).toContainText("Row 1, column 1. Material");
  await command(page, "next row");
  await command(page, "next cell");
  await expect(said).toContainText("Row 2, column 2. State: gas");
  await command(page, "quiz me");
  await expect(said).toContainText("Question 1.");
  await command(page, "option two");
  await expect(said).toContainText(/Right\.|Not this one/);
  await command(page, "bookmark this");
  await expect(said).toContainText("Bookmark saved");
  await command(page, "repeat that slowly");
  await page.getByText("Save this chapter, and bookmarks").click();
  await expect(page.locator(".access-marks li")).toHaveCount(1);
  for (const [button, start] of [["Book for a reader (EPUB)", "mimetype"], ["Audio pack (MP3)", "telugu/"]] as const) {
    const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: button }).click()]);
    const bytes = readFileSync(await file.path());
    expect(bytes.subarray(0, 2).toString()).toBe("PK");
    expect(bytes.includes(start)).toBe(true);
  }
});

test("a child is placed, reads along and a parent gets the week", async ({ page }) => {
  const errors = watchErrors(page);
  await fakeMicrophone(page);
  await page.goto("/foundation");
  await page.getByRole("button", { name: "Add a child" }).click();
  await page.getByRole("button", { name: "Child 🦜" }).click();
  // Words read well, then sentences not yet: the child starts at words.
  await page.getByRole("button", { name: "Read it aloud" }).click();
  await say(page, "గంట చెవి గాలి పాట నీరు");
  await expect(page.getByText("Heard 100% of the words.")).toBeVisible();
  await page.getByRole("button", { name: "Read it", exact: true }).click();
  await page.getByRole("button", { name: "Not yet" }).click();
  await page.getByRole("button", { name: "Story గంట" }).click();
  await page.getByRole("button", { name: "Read it aloud" }).click();
  await say(page, "నీరు");
  await expect(page.locator(".kid-read .missed")).toHaveCount(1);
  await expectAccessible(page);
  await expectNoSidewaysScroll(page);
  for (let line = 0; line < 3; line++) await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("img", { name: "Well done" })).toBeVisible();
  await page.goto("/foundation/grownups");
  await expect(page.getByText("Stories read: 1.")).toBeVisible();
  await expect(page.locator(".kid-report [lang=te]")).toContainText("గంట");
  await expectAccessible(page);
  expect(errors).toEqual([]);
});

test("a tapped word comes back for revision", async ({ page }) => {
  await page.goto("/read/sound");
  await page.locator("#p1 .term").first().click();
  await page.keyboard.press("Escape");
  await page.goto("/words");
  await page.getByRole("button", { name: "Show the meaning" }).click();
  await page.getByRole("button", { name: "I remembered" }).click();
  await expect(page.getByText("All done for today")).toBeVisible();
});

test("a Hindi reader sees Hindi beside the English, and no Telugu in the text", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "About me" }).click();
  await page.locator("#profile-language").selectOption("hi");
  await page.getByRole("button", { name: "Done" }).click();
  await page.goto("/read/sound");
  await expect(page.locator("#p2 .bank.te")).toContainText("ध्वनि");
  expect(/[\u0c00-\u0c7f]/.test(await page.locator("#p2").innerText())).toBe(false);
  await expectAccessible(page);
});
