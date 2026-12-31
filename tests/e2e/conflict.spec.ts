import { expect, test, type Page } from '@playwright/test';
import { calls, canvas, caret, hold, press, start } from '../harness/window';

const refusal = '/a.qmd: not saved, because this file was changed outside the editor';
const languages = [
  { language: 'Hebrew', text: 'שלום עולם.\n\nשנייה\n', word: 'עולם', typed: ' טוב', theirs: 'שלום עולם.\r\n\r\nשנייה [@smith2020] אחרת\n', other: 'אחרת', later: 'שלישית\n' },
  { language: 'Arabic', text: 'مرحبا بكم.\n\nثانية\n', word: 'بكم', typed: ' جميعا', theirs: 'مرحبا بكم.\r\n\r\nثانية [@smith2020] مختلفة\n', other: 'مختلفة', later: 'ثالثة\n' },
];
const button = (page: Page, name: string) => page.getByRole('dialog').getByRole('button', { name, exact: true });
const saves = async (page: Page) => (await calls(page)).filter(({ command }) => command === 'document_save').map(({ args }) => args);

for (const { language, text, word, typed, theirs, other, later } of languages) {
  const mine = text.replace(word, word + typed);
  /** Opens a file and edits it. `disk` is what each later look at the file finds. */
  const conflict = async (page: Page, disk: unknown[], answers: unknown[]) => {
    await start(page, [{ path: '/a.qmd', text, hash: 'one' }, ...disk], [refusal, ...answers]);
    await page.getByRole('button', { name: 'Open' }).click();
    await caret(page, word);
    await page.keyboard.type(typed);
    await press(page, 'KeyS', 's');
  };
  const changed = { path: '/a.qmd', text: theirs, hash: 'theirs' };

  test(`keeping mine replaces exactly the version that was found: ${language}`, async ({ page }) => {
    await conflict(page, [changed], [{ hash: 'two' }, { hash: 'three' }]);
    await expect(page.getByRole('dialog')).toHaveAccessibleName(/changed outside the editor/);
    expect(await saves(page)).toHaveLength(1);
    await button(page, 'Keep mine').click();
    await expect(page.locator('#message')).toHaveText('Saved');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await press(page, 'KeyS', 's');
    await expect.poll(async () => (await saves(page)).length).toBe(3);
    expect(await saves(page)).toEqual(['one', 'theirs', 'two'].map((expectedHash) => ({ path: '/a.qmd', text: mine, expectedHash })));
  });

  test(`dismissing the choice changes nothing, and saving asks again: ${language}`, async ({ page }) => {
    await conflict(page, [changed, changed], [refusal]);
    // Neither a shortcut nor typing reaches the document behind the choice.
    await expect(page.getByRole('dialog')).toBeVisible();
    for (const [code, key] of [['KeyZ', 'z'], ['KeyS', 's'], ['KeyO', 'o']]) expect(await press(page, code!, key!)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('img', { name: 'Unsaved changes' })).toBeVisible();
    await expect(page.locator('#message')).toHaveText('Not saved');
    await expect(canvas(page)).toContainText(word + typed);
    expect(await saves(page)).toHaveLength(1);
    // The caret is where it was.
    await page.keyboard.type('!');
    await expect(canvas(page)).toContainText(`${word}${typed}!`);
    await press(page, 'KeyS', 's');
    await button(page, 'Cancel').click();
    expect((await saves(page)).map(({ expectedHash }) => expectedHash)).toEqual(['one', 'one']);
  });

  test(`loading the disk version keeps its exact bytes: ${language}`, async ({ page }) => {
    await conflict(page, [changed, changed], [{ hash: 'theirs' }]);
    await button(page, 'Load the disk version').click();
    await expect(canvas(page)).toContainText(other);
    await expect(canvas(page)).not.toContainText(typed);
    await expect(page.getByRole('img', { name: 'Unsaved changes' })).toBeHidden();
    await expect(canvas(page).locator('.ProseMirror')).toBeFocused();
    expect(await saves(page)).toHaveLength(1);
    await press(page, 'KeyS', 's');
    await expect(page.locator('#message')).toHaveText('Saved');
    expect((await saves(page)).at(-1)).toEqual({ path: '/a.qmd', text: theirs, expectedHash: 'theirs' });
  });

  test(`what is typed while the disk version loads is not lost: ${language}`, async ({ page }) => {
    await conflict(page, [changed, changed, changed], []);
    await expect(page.getByRole('dialog')).toHaveCount(1);
    const { held, release } = await hold(page, 'document_open');
    await button(page, 'Load the disk version').click();
    await held();
    await page.keyboard.type('!');
    await release();
    // The answer was about the text without it.
    await expect(page.getByRole('dialog')).toHaveAccessibleName(/^This file was changed outside the editor/);
    await expect(canvas(page)).toContainText(`${word}${typed}!`);
    await button(page, 'Load the disk version').click();
    await expect(page.locator('#message')).toHaveText('Loaded the disk version');
    await expect(canvas(page)).toContainText(other);
  });

  test(`a file that changes again while the choice is open is asked about again: ${language}`, async ({ page }) => {
    const again = { path: '/a.qmd', text: later, hash: 'later' };
    // The third version is met by keeping mine, then by loading.
    await conflict(page, [changed, again, { ...changed, hash: 'fourth' }, { ...changed, hash: 'fourth' }], [refusal]);
    await button(page, 'Keep mine').click();
    await expect(page.getByRole('dialog')).toHaveAccessibleName(/changed again/);
    expect((await saves(page)).map(({ expectedHash }) => expectedHash)).toEqual(['one', 'theirs']);
    await button(page, 'Load the disk version').click();
    await expect(page.getByRole('dialog')).toHaveAccessibleName(/changed again/);
    await expect(canvas(page)).toContainText(word + typed);
    await button(page, 'Load the disk version').click();
    await expect(canvas(page)).toContainText(other);
  });

  test(`a file deleted while the choice is open loses nothing: ${language}`, async ({ page }) => {
    const gone = '/a.qmd: not saved, because this file no longer exists';
    const missing = '/a.qmd: No such file or directory';
    await conflict(page, [changed, missing, changed, missing], [gone, refusal]);
    await button(page, 'Keep mine').click();
    await expect(page.getByRole('alert')).toHaveText(gone);
    await press(page, 'KeyS', 's');
    await button(page, 'Load the disk version').click();
    await expect(page.getByRole('alert')).toHaveText(missing);
    await expect(canvas(page)).toContainText(word + typed);
    await expect(page.getByRole('img', { name: 'Unsaved changes' })).toBeVisible();
  });

  test(`Save As over the open file asks as saving does: ${language}`, async ({ page }) => {
    await start(page, [{ path: '/a.qmd', text, hash: 'one' }, changed], [refusal, { hash: 'two' }], [{ path: '/a.qmd', renamed: false, hash: 'theirs', isCurrent: true }]);
    await page.getByRole('button', { name: 'Open' }).click();
    await caret(page, word);
    await page.keyboard.type(typed);
    await page.getByRole('button', { name: 'Save As…' }).click();
    await button(page, 'Keep mine').click();
    await expect(page.locator('#message')).toHaveText('Saved');
    expect(await saves(page)).toEqual(['one', 'theirs'].map((expectedHash) => ({ path: '/a.qmd', text: mine, expectedHash })));
  });

  test(`the same change made on both sides is no conflict: ${language}`, async ({ page }) => {
    await conflict(page, [{ path: '/a.qmd', text: mine, hash: 'same' }], [{ hash: 'same' }]);
    await expect(page.locator('#message')).toHaveText('Saved');
    await press(page, 'KeyS', 's');
    await expect.poll(async () => (await saves(page)).at(-1)!.expectedHash).toBe('same');
  });

  test(`the comparison shows each difference in its own direction: ${language}`, async ({ page }) => {
    const again = { path: '/a.qmd', text: later, hash: 'later' };
    await conflict(page, [changed, again], [refusal, { hash: 'two' }]);
    await button(page, 'Compare').click();
    const comparison = page.getByRole('dialog').getByRole('region', { name: 'Differences' });
    await expect(comparison.getByRole('columnheader')).toHaveText(['Yours', 'On disk']);
    const cells = comparison.getByRole('cell');
    await expect(cells).toHaveText([mine.split('\n')[0]!, text.split('\n')[0]!, text.split('\n')[2]!, theirs.split('\r\n')[2]!.trim()]);
    for (const paragraph of await comparison.locator('[data-kind=paragraph]').all()) await expect(paragraph).toHaveCSS('direction', 'rtl');
    // The Latin citation keeps its own order inside the paragraph.
    const citation = comparison.locator('bdi', { hasText: '[@smith2020]' });
    await expect(citation).toHaveText('[@smith2020]');
    await expect(citation).toHaveCSS('unicode-bidi', 'isolate');
    // The disk version has other line endings, which can't be seen.
    await expect(comparison).toContainText('line endings');
    // Nothing in it can be edited, and looking wrote nothing.
    await expect(comparison.locator('[contenteditable=true]')).toHaveCount(0);
    expect(await saves(page)).toHaveLength(1);
    // The file changes once more: keeping mine doesn't reach the version that wasn't compared.
    await button(page, 'Keep mine').click();
    await expect(page.getByRole('dialog')).toHaveAccessibleName(/changed again/);
    await page.keyboard.press('Escape');
    await expect(canvas(page)).toContainText(word + typed);
    expect((await saves(page)).map(({ expectedHash }) => expectedHash)).toEqual(['one', 'theirs']);
  });

  test(`the comparison leaves out what is the same, and says when a difference can't be seen: ${language}`, async ({ page }) => {
    const same = `---\nlang: he\n---\n\n${word}\n\n`;
    await start(page, [
      { path: '/a.qmd', text: `${same}${word} 1\\. x\n\n- ${word}\n`, hash: 'one' },
      { path: '/a.qmd', text: `${same}${word} 1. x\n\n- ${word}\n\n${other}\n`, hash: 'theirs' },
    ], [refusal]);
    await page.getByRole('button', { name: 'Open' }).click();
    await expect(canvas(page)).toContainText(word);
    await press(page, 'KeyS', 's');
    await button(page, 'Compare').click();
    await expect(page.getByRole('dialog').getByRole('row')).toHaveText([
      'YoursOn disk', '2 blocks are the same', `${word} 1. x${word} 1. x`, 'These look the same but are written differently in the file',
      '1 block is the same', `Not in this version${other}`,
    ]);
    await expect(page.getByRole('dialog')).not.toContainText('line endings');
  });
}
