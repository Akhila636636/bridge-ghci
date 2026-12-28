import { expect, test } from "@playwright/test";
import { expectAccessible, expectNoSidewaysScroll, fakeMicrophone, say, watchErrors } from "./helpers";

test("every page opens cleanly, fits the screen and passes the accessibility checks", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  for (const path of ["/", "/read/sound", "/access/sound", "/modes", "/foundation", "/custom", "/add", "/teacher", "/teacher/sound", "/study", "/words", "/foundation/grownups", "/foundation/class", "/study/access", "/study/levels", "/study/log"]) {
    await test.step(path, async () => {
      await page.goto(path);
      await expect(page.locator("h1").first()).toBeVisible();
      await expectNoSidewaysScroll(page);
      await expectAccessible(page);
    });
  }
  expect(errors).toEqual([]);
});

test("high contrast and the largest text still work", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("bridge.v1", JSON.stringify({ contrast: true, textSize: 1.8, spacing: true })));
  for (const path of ["/", "/read/sound", "/access/sound", "/modes"]) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    await expectNoSidewaysScroll(page);
    await expectAccessible(page);
  }
});

test("a word opens its Telugu, and focus returns to the word", async ({ page }) => {
  await page.goto("/read/sound");
  const word = page.locator("#p1 .en .term").first();
  await word.focus();
  await page.keyboard.press("Enter");
  const card = page.getByRole("dialog", { name: "pulse" });
  await expect(card).toBeVisible();
  await expectAccessible(page);
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await expect(word).toBeFocused();
});

test("the reading level changes the English", async ({ page }) => {
  await page.goto("/read/sound");
  const first = page.locator("#p1 .en p").first();
  const slider = page.getByRole("slider", { name: "Reading level" });
  await slider.press("End");
  await expect(first).toContainText("Anything that generates a disturbance");
  await slider.press("Home");
  await expect(first).toContainText("Something shakes the air");
});

test("Telugu steps back after good answers, and comes back after wrong ones", async ({ page }) => {
  await page.goto("/read/sound");
  const sections = page.locator(".chapter-section");
  const check = (i: number) => sections.nth(i).locator(".check");
  const answer = async (i: number, right: string) => {
    await check(i).getByRole("button", { name: right, exact: true }).click();
    await check(i).getByRole("button", { name: /Next question|See what changed/ }).click();
  };
  await check(0).getByRole("button", { name: "Start the check" }).click();
  await answer(0, "A place where air particles are close together");
  await answer(0, "Your eardrum vibrates");
  await answer(0, "It moves back and forth near its own place");
  await answer(0, "The air moves along the same line as the sound");
  await expect(check(0)).toContainText("4 right in English");
  await expect(sections.nth(1).locator(".banks")).toHaveAttribute("data-support", "2");
  await expect(sections.nth(1).getByRole("button", { name: "Show Telugu" }).first()).toBeVisible();

  // Section 2: wrong in English and wrong in Telugu for each question.
  await check(1).getByRole("button", { name: "Start the check" }).click();
  for (let q = 0; q < 4; q++) {
    for (const _ of ["en", "te"]) {
      const options = check(1).locator(".option");
      const total = await options.count();
      // The right answer is only marked after answering, so pick one and see.
      const texts = await options.allInnerTexts();
      const pack = (await (await page.request.get("/api/chapters/sound")).json()) as { sections: { questions: { en: { options: string[] }; te: { options: string[] } }[] }[] };
      const question = pack.sections[1]!.questions[q]!;
      const wrong = texts.findIndex((t) => t !== question.en.options[0] && t !== question.te.options[0]);
      expect(total).toBe(4);
      await options.nth(wrong).click();
      const again = check(1).getByRole("button", { name: "తెలుగులో చూడు" });
      if (await again.isVisible()) await again.click();
    }
    await check(1).getByRole("button", { name: /Next question|See what changed/ }).click();
  }
  await expect(check(1)).toContainText("4 to look at again");
  await expect(sections.nth(2).locator(".banks")).toHaveAttribute("data-support", "3");

  await page.reload();
  await expect(check(0)).toContainText("4 right in English");
});

test("a doubt asked by voice gets the answer with its page", async ({ page }) => {
  await fakeMicrophone(page);
  await page.goto("/read/sound");
  await page.getByRole("button", { name: "Ask a doubt" }).click();
  await page.getByRole("button", { name: "Speak now" }).click();
  expect(await page.evaluate(() => (window as unknown as { micLanguage: () => string }).micLanguage())).toBe("te-IN");
  await say(page, "echo అంటే ఏమిటి");
  const panel = page.getByRole("dialog");
  await expect(panel.locator(".answer")).toContainText("Page 3");
  await expectAccessible(page);
  await panel.getByRole("button", { name: /Show me in the chapter/ }).click();
  await expect(page.locator("#p7")).toBeInViewport();
});

test("a doubt outside the chapter is refused and reaches the teacher", async ({ page }) => {
  await page.goto("/read/sound");
  await page.getByRole("button", { name: "Ask a doubt" }).click();
  await page.getByLabel("Type your doubt").fill("who won the cricket world cup");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "This is not in the chapter." })).toBeVisible();
  await page.getByRole("button", { name: "Send it to the teacher" }).click();
  await expect(page.getByText("Your teacher will see this doubt.")).toBeVisible();
});

test("a word the chapter only mentions gets its paragraph, marked as a mention, and the teacher", async ({ page }) => {
  await page.goto("/read/sound");
  await page.getByRole("button", { name: "Ask a doubt" }).click();
  await page.getByLabel("Type your doubt").fill("kinetic energy formula enti");
  await page.keyboard.press("Enter");
  await expect(page.getByText("It may not answer your doubt.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Send it to the teacher" })).toBeVisible();
});

test("a blocked or missing microphone says what to do", async ({ page }) => {
  await fakeMicrophone(page);
  await page.goto("/read/sound");
  await page.getByRole("button", { name: "Ask a doubt" }).click();
  await page.getByRole("button", { name: "Speak now" }).click();
  await page.evaluate(() => (window as unknown as { micFails: (e: string) => void }).micFails("not-allowed"));
  await expect(page.getByRole("alert")).toContainText("microphone is switched off");
});

test("the interface can be in Telugu", async ({ page }) => {
  await page.goto("/read/sound");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("switch", { name: /Interface in Telugu/ }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "డౌట్ అడుగు" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "te");
});

test("Access can be steered by voice and answers doubts aloud", async ({ page }) => {
  await fakeMicrophone(page);
  await page.goto("/access/sound");
  const speakUp = async (text: string) => {
    await page.getByRole("button", { name: "Speak", exact: true }).click();
    await say(page, text);
  };
  await speakUp("go to section three");
  await expect(page.locator("#ear-echoes-and-sonar")).toBeInViewport();
  await speakUp("what is an echo");
  await expect(page.getByRole("link", { name: "Go to page 3" })).toBeVisible();
  await speakUp("who is the prime minister");
  await expect(page.locator(".player-say")).toContainText("not in this chapter");
});
