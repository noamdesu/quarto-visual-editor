import { expect, test } from '@playwright/test';
import { compare, measure, typeKeys } from '../harness/effort';
import rstudio from '../harness/rstudio-tasks.json' with { type: 'json' };

const blank = '<div id="doc" contenteditable></div><dialog><button>x</button></dialog>';
const cite = rstudio.tasks.find((t) => t.id === 'cite-said-locator')!;

// The M2b citation flow is chord, name, Enter, locator, Enter. Until it exists, this
// checks that the harness counts that sequence correctly in every script.
for (const name of ['said', 'סעיד', 'سعيد']) {
  test(`counts and compares the citation sequence typed as ${name}`, async ({ page }, info) => {
    await page.setContent(blank);
    await page.focus('#doc');
    const effort = await measure(page, async () => {
      await page.keyboard.press('Control+Shift+F8');
      await typeKeys(page, name);
      await page.keyboard.press('Enter');
      await typeKeys(page, '45');
      await page.keyboard.press('Enter');
    });
    await expect(page.locator('#doc')).toContainText(name);
    expect(effort).toEqual({ keystrokes: 9, modals: 0, focusLeaves: 0 });
    const comparison = compare(cite, effort);
    expect(comparison).toMatchObject({ withinTarget: true, keystrokesSaved: 6, rstudio: { keystrokes: 15, source: 'reconstructed' } });
    await info.attach('rstudio-comparison', { body: JSON.stringify(comparison, null, 2), contentType: 'application/json' });
  });
}

test('a dialog is counted, and so is the focus it takes', async ({ page }) => {
  await page.setContent(blank);
  await page.focus('#doc');
  const effort = await measure(page, () => page.evaluate(() => document.querySelector('dialog')!.showModal()));
  expect(effort).toEqual({ keystrokes: 0, modals: 1, focusLeaves: 1 });
  expect(compare(cite, effort).withinTarget).toBe(false);
});

test('a measured RStudio count replaces the reconstructed one', () => {
  const task = { ...cite, rstudio: { reconstructed: 15, measured: 13 } };
  const effort = { keystrokes: 9, modals: 0, focusLeaves: 0 };
  expect(compare(task, effort)).toMatchObject({ keystrokesSaved: 4, rstudio: { keystrokes: 13, source: 'measured' } });
});
