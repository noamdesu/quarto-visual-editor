import { expect, test, type Page } from '@playwright/test';
import { calls, canvas, caret, close, closed, compose, hold, press, start } from '../harness/window';

const cases = [
  { language: 'Hebrew', path: '/מחקר/פרק א.qmd', name: 'פרק א.qmd', text: 'שָׁלוֹם עולם\r\n', word: 'עולם', typed: ' טוב' },
  { language: 'Arabic', path: '/بحث/فصل١.qmd', name: 'فصل١.qmd', text: 'مرحبًا بكم\r\n', word: 'بكم', typed: ' جميعا' },
];

for (const { language, path, name, text, word, typed } of cases) {
  const edited = text.replace(word, word + typed);
  const prompt = (page: Page) => page.getByRole('dialog');
  const choose = (page: Page, label: string) => prompt(page).getByRole('button', { name: label, exact: true }).click();
  const show = async (page: Page, saves: unknown[] = [], opens: unknown[] = [], targets: unknown[] = []) => {
    await start(page, opens, saves, targets, { path, text, hash: 'one' });
    await expect(page.locator('#message')).toHaveText('Opened');
  };
  const edit = async (page: Page) => {
    await caret(page, word);
    await page.keyboard.type(typed);
    await expect(page.locator('#unsaved')).toBeVisible();
  };
  const saves = async (page: Page) => (await calls(page)).filter(({ command }) => command === 'document_save').map(({ args }) => args);

  test(`a window shows the file it was opened for: ${language}`, async ({ page }) => {
    await show(page);
    await expect(page.locator('#document-name')).toHaveText(name);
    await expect(canvas(page)).toContainText(text.trim());
    expect(await calls(page)).toEqual([]);
  });

  test(`a file that can't be opened is named, and the window stays usable: ${language}`, async ({ page }) => {
    const missing = path.replace('.qmd', '.txt');
    await start(page, [{ path, text, hash: 'one' }], [], [], `${missing}: No such file or directory`);
    await expect(page.getByRole('alert')).toHaveText(`${missing}: No such file or directory`);
    await expect(page.getByRole('alert').locator('.code')).toHaveText(missing);
    await press(page, 'KeyO', 'o');
    await expect(page.locator('#document-name')).toHaveText(name);
  });

  test(`Ctrl+Shift+N and the button open another window: ${language}`, async ({ page }) => {
    await show(page);
    expect(await press(page, 'KeyN', language === 'Hebrew' ? 'מ' : 'ى', { shiftKey: true })).toBe(true);
    await page.getByRole('button', { name: 'New window' }).click();
    await expect.poll(() => calls(page)).toEqual([{ command: 'window_open', args: {} }, { command: 'window_open', args: {} }]);
  });

  test(`closing without unsaved changes asks nothing: ${language}`, async ({ page }) => {
    await show(page);
    await close(page);
    await expect.poll(() => closed(page)).toBe(true);
    await expect(prompt(page)).toHaveCount(0);
  });

  test(`cancelling keeps the window, the edits and the caret: ${language}`, async ({ page }) => {
    await show(page);
    await edit(page);
    for (const cancel of [() => choose(page, 'Cancel'), () => page.keyboard.press('Escape')]) {
      await close(page);
      await expect(prompt(page)).toHaveAccessibleName('Save your changes before closing?');
      await close(page);
      await expect(prompt(page).getByRole('button')).toHaveText(['Save', 'Discard', 'Cancel']);
      await cancel();
      await expect(prompt(page)).toHaveCount(0);
    }
    await page.keyboard.type('!');
    await expect(canvas(page)).toContainText(`${edited.trim()}!`);
    expect(await calls(page)).toEqual([]);
  });

  test(`the webview's menu, whose Reload would lose the edits, opens only where text can be typed: ${language}`, async ({ page }) => {
    await show(page);
    await edit(page);
    const opens = (selector: string) => page.locator(selector).first().evaluate((element) =>
      element.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })));
    expect(await Promise.all(['.ProseMirror p', 'main', 'header', '#message', 'body'].map(opens))).toEqual([true, false, false, false, false]);
  });

  test(`discarding closes without saving: ${language}`, async ({ page }) => {
    await show(page);
    await edit(page);
    await close(page);
    await choose(page, 'Discard');
    await expect.poll(() => closed(page)).toBe(true);
    expect(await saves(page)).toEqual([]);
  });

  test(`saving closes once the file is written: ${language}`, async ({ page }) => {
    await show(page, [{ hash: 'two' }]);
    await edit(page);
    await close(page);
    await choose(page, 'Save');
    await expect.poll(async () => (await calls(page)).map(({ command }) => command)).toEqual(['document_save', 'window_close']);
    expect(await saves(page)).toEqual([{ path, text: edited, expectedHash: 'one' }]);
  });

  test(`a save that fails while closing keeps the window and the edits: ${language}`, async ({ page }) => {
    const refusal = `${path}: not saved, because this file was changed outside the editor`;
    await show(page, [refusal]);
    await edit(page);
    await close(page);
    await choose(page, 'Save');
    await expect(page.getByRole('alert')).toHaveText(refusal);
    await expect(page.locator('#unsaved')).toBeVisible();
    await expect(canvas(page)).toContainText(edited.trim());
    expect(await closed(page)).toBe(false);
    // The window can still be closed.
    await close(page);
    await choose(page, 'Discard');
    await expect.poll(() => closed(page)).toBe(true);
  });

  test(`a conflict met while closing keeps the window until something is saved: ${language}`, async ({ page }) => {
    const refusal = `${path}: not saved, because this file was changed outside the editor`;
    const theirs = { path, text: `${text}!`, hash: 'theirs' };
    await show(page, [refusal, refusal, { hash: 'two' }], [theirs, theirs]);
    await edit(page);
    await close(page);
    await choose(page, 'Save');
    await choose(page, 'Cancel');
    await expect(page.locator('#message')).toHaveText('Not saved');
    expect(await closed(page)).toBe(false);
    await close(page);
    await choose(page, 'Save');
    await choose(page, 'Keep mine');
    await expect.poll(() => closed(page)).toBe(true);
    expect((await saves(page)).at(-1)).toEqual({ path, text: edited, expectedHash: 'theirs' });
  });

  test(`loading the disk version while closing shows it: ${language}`, async ({ page }) => {
    const theirs = { path, text: `${word}!`, hash: 'theirs' };
    await show(page, [`${path}: changed`], [theirs, theirs]);
    await edit(page);
    await close(page);
    await choose(page, 'Save');
    await choose(page, 'Load the disk version');
    await expect(page.locator('#message')).toHaveText('Loaded the disk version');
    await expect(canvas(page)).toHaveText(`${word}!`);
    expect(await closed(page)).toBe(false);
  });

  test(`text still being composed counts as a change, and is saved: ${language}`, async ({ page }) => {
    await show(page, [{ hash: 'two' }]);
    await caret(page, word);
    await compose(page, typed);
    await close(page);
    await choose(page, 'Cancel');
    await expect(prompt(page)).toHaveCount(0);
    await page.keyboard.type('!');
    await close(page);
    await choose(page, 'Save');
    await expect.poll(() => closed(page)).toBe(true);
    expect(await saves(page)).toEqual([{ path, text: edited.replace(typed, `${typed}!`), expectedHash: 'one' }]);
  });

  test(`closing during a save waits for its answer, and asks only once: ${language}`, async ({ page }) => {
    await show(page, [{ hash: 'two' }]);
    await edit(page);
    const { release } = await hold(page, 'document_save');
    await press(page, 'KeyS', 's');
    await page.keyboard.type('!');
    await close(page);
    await close(page);
    expect(await closed(page)).toBe(false);
    await release();
    await expect(prompt(page)).toHaveCount(1);
    await choose(page, 'Cancel');
    await expect(prompt(page)).toHaveCount(0);
    expect(await closed(page)).toBe(false);
  });

  test(`a new document asks where to go before its window closes: ${language}`, async ({ page }) => {
    await start(page, [], [{ hash: 'two' }], [null, { path, renamed: false, hash: null, isCurrent: false }]);
    await press(page, 'KeyN', 'n');
    await expect(page.locator('#message')).toHaveText('New document');
    await page.keyboard.type(word);
    // Not choosing a place is not a yes to losing the text.
    await close(page);
    await choose(page, 'Save');
    await expect.poll(async () => (await calls(page)).length).toBe(1);
    await expect(prompt(page)).toHaveCount(0);
    await expect(page.locator('#unsaved')).toBeVisible();
    expect(await closed(page)).toBe(false);
    // Another new document would take this one's place.
    await press(page, 'KeyN', 'n');
    await expect(prompt(page)).toHaveAccessibleName('Save your changes before starting a new document?');
    await choose(page, 'Cancel');
    await expect(canvas(page)).toContainText(word);
    await close(page);
    await choose(page, 'Save');
    await expect.poll(() => closed(page)).toBe(true);
    expect((await saves(page))[0]).toMatchObject({ path, expectedHash: null, text: expect.stringContaining(word) });
  });

  test(`opening another file asks first: ${language}`, async ({ page }) => {
    const other = { path: '/b.qmd', text: 'x', hash: 'b' };
    // The refused save looks at the file again, and can't read it.
    await show(page, ['no', { hash: 'two' }], ['unreadable', other, { ...other, path: '/c.qmd' }]);
    await edit(page);
    const open = page.getByRole('button', { name: 'Open', exact: true });
    await open.click();
    await expect(prompt(page)).toHaveAccessibleName('Save your changes before opening another document?');
    // Shortcuts can't reach the document behind the question.
    expect(await press(page, 'KeyZ', 'z')).toBe(true);
    await choose(page, 'Cancel');
    await expect(open).toBeFocused();
    await expect(canvas(page)).toContainText(edited.trim());
    await open.click();
    await choose(page, 'Save');
    await expect(page.getByRole('alert')).toHaveText('no');
    await expect(page.locator('#document-name')).toHaveText(name);
    await open.click();
    await choose(page, 'Save');
    await expect(page.locator('#document-name')).toHaveText('b.qmd');
    expect((await saves(page)).at(-1)).toEqual({ path, text: edited, expectedHash: 'one' });
    await caret(page, 'x');
    await page.keyboard.type('y');
    await open.click();
    await choose(page, 'Discard');
    await expect(page.locator('#document-name')).toHaveText('c.qmd');
  });

  /** Opens a file, doing something else while the system's dialog is up. */
  const openWhile = async (page: Page, meanwhile: () => Promise<void>) => {
    const { held, release } = await hold(page, 'document_open');
    await press(page, 'KeyO', 'o');
    await held();
    await meanwhile();
    await release();
  };
  const other = { path: '/b.qmd', text: 'x', hash: 'b' };

  test(`what is typed while the Open dialog is up is asked about: ${language}`, async ({ page }) => {
    await show(page, [], [other, other]);
    await openWhile(page, () => edit(page));
    await expect(prompt(page)).toHaveAccessibleName('Save your changes before opening another document?');
    await choose(page, 'Cancel');
    await expect(page.locator('#document-name')).toHaveText(name);
    await expect(canvas(page)).toContainText(edited.trim());
    await expect(page.locator('#unsaved')).toBeVisible();
    // Discarding covers only what was there by then.
    const { held, release } = await hold(page, 'document_open');
    await press(page, 'KeyO', 'o');
    await choose(page, 'Discard');
    await held();
    await caret(page, typed);
    await page.keyboard.type('!');
    await release();
    await expect(prompt(page)).toHaveCount(1);
    await expect(canvas(page)).toContainText(`${edited.trim()}!`);
    await choose(page, 'Discard');
    await expect(page.locator('#document-name')).toHaveText('b.qmd');
    expect(await saves(page)).toEqual([]);
  });

  test(`the open file, chosen again and saved on the way, opens as it was saved: ${language}`, async ({ page }) => {
    await show(page, [{ hash: 'two' }, { hash: 'three' }], [{ path, text, hash: 'one' }, { path, text: edited, hash: 'two' }]);
    await openWhile(page, () => edit(page));
    await choose(page, 'Save');
    await expect(page.locator('#message')).toHaveText('Opened');
    await expect(canvas(page)).toContainText(edited.trim());
    await press(page, 'KeyS', 's');
    await expect.poll(() => saves(page)).toEqual([{ path, text: edited, expectedHash: 'one' }, { path, text: edited, expectedHash: 'two' }]);
  });

  test(`text being composed when the Open dialog answers is asked about, and saved whole: ${language}`, async ({ page }) => {
    await show(page, [{ hash: 'two' }], [other, other]);
    await openWhile(page, async () => {
      await caret(page, word);
      await compose(page, typed);
    });
    await choose(page, 'Save');
    await expect(page.locator('#document-name')).toHaveText('b.qmd');
    expect(await saves(page)).toEqual([{ path, text: edited, expectedHash: 'one' }]);
  });

  test(`text composed while a save before closing is written is asked about: ${language}`, async ({ page }) => {
    await show(page, [{ hash: 'two' }]);
    await edit(page);
    const { held, release } = await hold(page, 'document_save');
    await close(page);
    await choose(page, 'Save');
    await held();
    await compose(page, typed);
    await release();
    await expect(prompt(page)).toHaveCount(1);
    expect(await closed(page)).toBe(false);
    await choose(page, 'Cancel');
    await expect(canvas(page)).toContainText(edited.trim() + typed);
  });
}
