import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/** Fails with the rule and the element, so a problem can be found quickly. */
export async function expectAccessible(page: Page) {
  // Let entrance movements finish, or half-faded text is measured.
  await page.waitForTimeout(400);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
  expect.soft(violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(" ")} (${n.failureSummary?.split("\n")[1]?.trim()})`).join(" | ")}`)).toEqual([]);
}

export async function expectNoSidewaysScroll(page: Page) {
  const [content, view] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(content).toBeLessThanOrEqual(view! + 1);
}

/** Stands in for the browser's speech recognition. `window.say(text)` is what the microphone hears. */
export async function fakeMicrophone(page: Page) {
  await page.addInitScript(() => {
    type Fake = { lang: string; onresult?: (e: unknown) => void; onend?: () => void; onerror?: (e: unknown) => void };
    const scope = window as unknown as Record<string, unknown>;
    let active: Fake | null = null;
    class SpeechRecognition {
      lang = "";
      start() {
        active = this as unknown as Fake;
      }
      stop() {
        active?.onend?.();
      }
      abort() {
        active = null;
      }
    }
    scope.SpeechRecognition = scope.webkitSpeechRecognition = SpeechRecognition;
    scope.say = (text: string) => {
      active?.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: true })] });
      active?.onend?.();
    };
    scope.micFails = (error: string) => {
      active?.onerror?.({ error });
      active?.onend?.();
    };
    scope.micLanguage = () => active?.lang;
  });
}

export const say = (page: Page, text: string) => page.evaluate((t) => (window as unknown as { say: (t: string) => void }).say(t), text);

/** Collects anything the browser complains about. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return errors;
}
