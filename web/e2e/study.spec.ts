import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { expectAccessible } from "./helpers";

const plan = JSON.parse(readFileSync("public/study.json", "utf8")) as { groups: string[]; questions: { options: string[]; answer: number }[]; pre: { options: string[]; answer: number }[] };

for (const group of ["bridge", "english"]) {
  test(`one student in the ${group} group`, async ({ page }) => {
    const seat = plan.groups.indexOf(group) + 1;
    await page.goto("/study");
    await expect(page.getByRole("button", { name: "Start reading" })).toBeDisabled();
    await page.getByLabel(/Seat number/).fill(String(seat));
    await page.getByLabel("No", { exact: true }).check();
    await page.getByLabel(/signed the note/).check();
    await page.getByRole("button", { name: "Start reading" }).click();
    for (const q of plan.pre) await page.getByRole("button", { name: q.options[q.answer]!, exact: true }).click();
    await expect(page.locator("#p1")).toBeVisible();
    // The English group must not see any Telugu.
    const telugu = await page.locator("main").innerText();
    expect(/[\u0c00-\u0c7f]/.test(telugu)).toBe(group === "bridge");
    await expectAccessible(page);
    await page.getByRole("button", { name: "I have finished reading" }).click();
    for (const [i, q] of plan.questions.entries()) {
      if (i === 9) await page.getByRole("button", { name: "I do not know" }).click();
      else await page.getByRole("button", { name: q.options[i === 8 ? (q.answer + 1) % 4 : q.answer]!, exact: true }).click();
    }
    for (const scale of await page.locator(".scale").all()) await scale.getByRole("radio", { name: "4" }).check();
    await page.getByRole("button", { name: "Finish" }).click();
    await page.getByRole("button", { name: "Next student" }).click();
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save as a spreadsheet file" }).click()]);
    const [, row] = readFileSync(await download.path(), "utf8").split("\r\n");
    expect(row).toMatch(new RegExp(`^${seat},${group},no,\\d{4}-\\d\\d-\\d\\d,5,8,\\d+,\\d+,4,4,4,'11111111`));
    await page.getByLabel(/Seat number/).fill(String(seat));
    await expect(page.getByText("already has a result")).toBeVisible();
  });
}
