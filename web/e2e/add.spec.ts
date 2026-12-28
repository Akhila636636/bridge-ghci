import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { expectAccessible } from "./helpers";

// Reading a PDF and checking several screens can pass the usual limit on a slow laptop.
test.describe.configure({ timeout: 90_000 });

const sample = readFileSync("public/packs/sound/sound-chapter.pdf");

/** A different file each time, so every test gets its own chapter. */
const fresh = (name = "chapter.pdf") => ({ name, mimeType: "application/pdf", buffer: Buffer.concat([sample, Buffer.from(`\n% ${Math.random()}\n`)]) });
const choose = (page: Page, file: { name: string; mimeType: string; buffer: Buffer }) => page.getByLabel("Chapter file").setInputFiles(file);

// These tests upload files to one shared server, so they run in order, not side by side.
test.describe.configure({ mode: "serial" });

test("a new PDF is split, read and asked about without AI", async ({ page }) => {
  await page.goto("/add");
  await choose(page, fresh());
  await expect(page.getByText(/Split into \d sections/)).toBeVisible({ timeout: 30_000 });
  await expectAccessible(page);
  await page.getByRole("link", { name: "Choose a learner mode" }).click();
  await expect(page.getByRole("link", { name: /^Bridge / })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("link", { name: /^Bridge / }).click();
  await expect(page.getByRole("heading", { level: 2, name: /Echoes/ })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Ask a doubt" }).click();
  await page.getByLabel("Type your doubt").fill("echo ante enti");
  await page.keyboard.press("Enter");
  await expect(page.locator(".answer")).toContainText(/Page \d/);
  await page.goto("/");
  await expect(page.getByText(/waiting for a teacher/)).toBeVisible();
});

test("the sample PDF opens the prepared chapter at once", async ({ page }) => {
  await page.goto("/add");
  await choose(page, { name: "sound.pdf", mimeType: "application/pdf", buffer: sample });
  await expect(page.getByText("Bridge already knows this chapter.")).toBeVisible({ timeout: 30_000 });
});

test("wrong files get a plain reason and the page stays usable", async ({ page }) => {
  await page.goto("/add");
  await choose(page, { name: "notes.docx", mimeType: "application/msword", buffer: Buffer.from("x") });
  await expect(page.getByRole("alert")).toContainText("PDF files and photos");
  await choose(page, { name: "broken.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 nothing here") });
  await expect(page.getByRole("alert")).toContainText(/could not|damaged|not/i, { timeout: 15_000 });
  await choose(page, { name: "huge.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(16 * 1024 * 1024) });
  await expect(page.getByRole("alert")).toContainText("larger than 15 MB");
  await expect(page.getByRole("button", { name: "Choose a file" })).toBeEnabled();
});

test("a teacher translates in the browser, checks and publishes; the student then sees Telugu", async ({ page }) => {
  // Chrome's translator is replaced, because the test browser has no language packs.
  await page.addInitScript(() => {
    (window as unknown as Record<string, unknown>).Translator = {
      availability: async () => "available",
      create: async () => ({ translate: async (text: string) => `ఇది తెలుగు వాక్యం ${text.match(/\d[\d .]*/g)?.join(" ") ?? ""}`.trim(), destroy: () => undefined }),
    };
  });
  await page.goto("/add");
  await choose(page, fresh("lesson.pdf"));
  await page.getByRole("link", { name: "Add the Telugu at the teacher's desk" }).click();
  await page.getByRole("button", { name: "Translate in this browser" }).click();
  await expect(page.getByText(/0 of \d+ checked/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Translate in this browser" })).toBeHidden({ timeout: 20_000 });
  const id = page.url().split("/").pop()!;

  await page.goto(`/read/${id}`);
  await expect(page.getByText("appear after a teacher has checked them")).toBeVisible();
  await expect(page.locator("#p1 .te")).not.toContainText("ఇది తెలుగు వాక్యం");

  await page.goto(`/teacher/${id}`);
  await expect(page.getByRole("button", { name: "Publish to students" })).toBeDisabled();
  const telugu = page.getByLabel("Telugu", { exact: true }).first();
  await telugu.fill("టీచర్ సరిచేసిన వాక్యం.");
  await page.getByRole("button", { name: "Save my version" }).click();
  await expect(page.getByText(/1 of \d+ checked/)).toBeVisible();
  const sections = await page.getByRole("navigation", { name: "Sections" }).getByRole("button").count();
  for (let i = 0; i < sections; i++) {
    await page.getByRole("navigation", { name: "Sections" }).getByRole("button").nth(i).click();
    const approve = page.getByRole("button", { name: "Approve this section" });
    if (await approve.isVisible()) {
      await approve.click();
      await expect(page.getByRole("navigation", { name: "Sections" }).getByRole("button").nth(i)).toContainText("Checked");
    }
  }
  await page.getByRole("button", { name: "Publish to students" }).click();
  await expect(page.getByRole("button", { name: "Take it back" })).toBeVisible();
  await page.goto(`/read/${id}`);
  await expect(page.locator("#p1 .te")).toContainText("టీచర్ సరిచేసిన వాక్యం.");
});

test("a teacher's answer reaches the next student who asks", async ({ page }, info) => {
  const doubt = `reverberation ${info.project.name} auditorium ante enti`;
  await page.request.post("/api/doubts", { data: { chapter: "sound", text: doubt } });
  await page.goto("/teacher");
  const card = page.locator(".open-doubt", { hasText: doubt });
  await card.getByRole("button", { name: "Answer it" }).click();
  await card.getByLabel("Answer in English").fill("Many echoes mixing together in a hall.");
  await card.getByRole("button", { name: "Save for every student" }).click();
  await expect(card).toBeHidden();
  await page.goto("/read/sound");
  await page.getByRole("button", { name: "Ask a doubt" }).click();
  await page.getByLabel("Type your doubt").fill(doubt);
  await page.keyboard.press("Enter");
  await expect(page.locator(".answer")).toContainText("Many echoes mixing together in a hall.");
});

test("one uploaded chapter opens in all three modes, and a child sees its stories only after a teacher", async ({ page }) => {
  await page.goto("/add");
  await choose(page, fresh("shared.pdf"));
  await page.getByRole("link", { name: "Choose a learner mode" }).click();
  await expect(page.getByRole("link", { name: /Foundation/ })).toBeVisible();
  const id = page.url().split("/").pop()!;
  await page.getByRole("link", { name: /Access/ }).click();
  await expect(page.getByRole("button", { name: "Speak", exact: true })).toBeVisible();

  const before = await (await page.request.get(`/api/chapters/${id}`)).json();
  expect(before.stories).toEqual([]);

  await page.goto(`/teacher/${id}`);
  await page.getByRole("navigation", { name: "Sections" }).getByRole("button", { name: /Stories/ }).click();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Approve this section" }).click();
  await expect(page.getByRole("navigation", { name: "Sections" }).getByRole("button", { name: /Stories/ })).toContainText("Checked");

  await page.goto(`/foundation/from/${id}`);
  await page.getByRole("button", { name: "Add a child" }).click();
  await page.getByRole("button", { name: "Child 🦜" }).click();
  await page.getByRole("button", { name: "Read it", exact: true }).click();
  await page.getByRole("button", { name: "Not yet" }).click();
  await page.getByRole("button", { name: /^Story / }).click();
  await expect(page.locator(".kid-read")).toContainText(/[\u0c00-\u0c7f]/);
});
