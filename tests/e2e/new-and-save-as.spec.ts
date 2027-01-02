import { expect, test, type Page } from '@playwright/test';
import { calls, canvas, caret, hold, press, saved, start } from '../harness/window';

const HEADER = '---\nformat:\n  typst:\n    citeproc: true\n---\n';
const button = (page: Page, name: string) => page.getByRole('toolbar').getByRole('button', { name, exact: true });
const unsaved = (page: Page) => page.getByRole('img', { name: 'Unsaved changes' });
const message = (page: Page) => page.locator('#message');
const alert = (page: Page) => page.getByRole('alert');
const dialog = (page: Page) => page.getByRole('dialog');
const last = async (page: Page) => (await calls(page)).at(-1);
const target = (path: string, more = {}) => ({ path, renamed: false, hash: null, isCurrent: false, ...more });

const cases = [
  { language: 'he', label: 'Hebrew', name: 'פרק א.qmd', word: 'שלום', n: 'מ', s: 'ד' },
  { language: 'ar', label: 'Arabic', name: 'فصل١.qmd', word: 'مرحبا', n: 'ى', s: 'س' },
];
for (const { language, label, name, word, n, s } of cases) {
  const open = async (page: Page, text: string, saves: unknown[] = [{ hash: 'two' }, { hash: 'three' }], targets: unknown[] = []) => {
    await start(page, [{ path: `/a/${name}`, text, hash: 'one' }], saves, targets);
    await button(page, 'Open').click();
    await expect(message(page)).toHaveText(/^Opened/);
  };

  test(`a new document is typed in at once, and its first save asks where: ${name}`, async ({ page }) => {
    await start(page, [], [{ hash: 'one' }, { hash: 'two' }], [null, target(`/א ب/${name}`)]);
    expect(await press(page, 'KeyN', n)).toBe(true);
    await expect(page.locator('#document-name')).toHaveText('Untitled');
    await expect(unsaved(page)).toBeHidden();
    await expect(canvas(page).locator('.ProseMirror')).toBeFocused();
    await page.keyboard.type(word);
    await expect(canvas(page).locator('p[data-kind=paragraph]')).toHaveText(word);
    await expect(canvas(page).locator('p[data-kind=paragraph]')).toHaveCSS('direction', 'rtl');

    // Cancelled: nothing is written and nothing changes.
    await press(page, 'KeyS', s);
    await expect.poll(() => last(page)).toEqual({ command: 'document_save_target', args: { current: null } });
    await expect(page.locator('#document-name')).toHaveText('Untitled');
    await expect(unsaved(page)).toBeVisible();

    const text = `${HEADER}\n${word}\n`;
    expect(await saved(page)).toBe(text);
    expect(await last(page)).toEqual({ command: 'document_save', args: { path: `/א ب/${name}`, text, expectedHash: null } });
    await expect(page.locator('#document-name')).toHaveText(name);
    await expect(unsaved(page)).toBeHidden();
    // From now on it is an ordinary file.
    await saved(page);
    expect(await last(page)).toEqual({ command: 'document_save', args: { path: `/א ب/${name}`, text, expectedHash: 'one' } });
  });

  test(`New doesn't lose unsaved changes, and an untouched new document has none: ${name}`, async ({ page }) => {
    await open(page, `${word}\n`);
    await caret(page, word);
    await page.keyboard.type('x');
    await button(page, 'New').click();
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await expect(canvas(page)).toContainText(`${word}x`);
    await saved(page);
    for (let i = 0; i < 2; i += 1) {
      await button(page, 'New').click();
      await expect(message(page)).toHaveText('New document');
      await expect(page.locator('#document-name')).toHaveText('Untitled');
    }
  });

  test(`Save As goes on in the new file: ${name}`, async ({ page }) => {
    await open(page, `${word}\r\n`, [{ hash: 'two' }, { hash: 'three' }], [target(`/b/${name}`)]);
    await press(page, 'KeyS', s.toUpperCase(), { shiftKey: true });
    await expect(message(page)).toHaveText('Saved');
    await saved(page);
    expect((await calls(page)).slice(1)).toEqual([
      { command: 'document_save_target', args: { current: `/a/${name}` } },
      { command: 'document_save', args: { path: `/b/${name}`, text: `${word}\r\n`, expectedHash: null } },
      { command: 'document_save', args: { path: `/b/${name}`, text: `${word}\r\n`, expectedHash: 'two' } },
    ]);
  });

  test(`typing goes on while Save As waits for its dialog and for the disk: ${name}`, async ({ page }) => {
    await open(page, `${word}\n`, [{ hash: 'two' }, { hash: 'three' }], [target(`/b/${name}`)]);
    await caret(page, word);
    const dialog = await hold(page, 'document_save_target');
    await press(page, 'KeyS', s.toUpperCase(), { shiftKey: true });
    await dialog.held();
    await page.keyboard.type('x');
    const disk = await hold(page, 'document_save');
    await dialog.release();
    await disk.held();
    await page.keyboard.type('y');
    await disk.release();
    await expect(page.locator('#document-name')).toHaveText(name);
    await expect(unsaved(page)).toBeVisible();
    expect(await saved(page)).toBe(`${word}xy\n`);
    expect((await calls(page)).slice(2).map(({ args }) => args)).toEqual([
      { path: `/b/${name}`, text: `${word}x\n`, expectedHash: null }, { path: `/b/${name}`, text: `${word}xy\n`, expectedHash: 'two' },
    ]);
  });

  test(`a failed Save As changes nothing about the open document: ${name}`, async ({ page }) => {
    const refusal = `/b/${name}: not saved, because this file was changed outside the editor`;
    await open(page, `${word}\n`, [refusal, { hash: 'two' }], [target(`/b/${name}`), `/c/${name}: this is not a file`]);
    await caret(page, word);
    await page.keyboard.type('x');
    for (const reason of [refusal, `/c/${name}: this is not a file`]) {
      await button(page, 'Save As…').click();
      await expect(alert(page)).toHaveText(reason);
      await expect(unsaved(page)).toBeVisible();
    }
    await saved(page);
    expect(await last(page)).toEqual({ command: 'document_save', args: { path: `/a/${name}`, text: `${word}x\n`, expectedHash: 'one' } });
  });

  test(`a file the system's dialog could not ask about is replaced only on a yes: ${name}`, async ({ page }) => {
    const there = target(`/b/${name}`, { renamed: true, hash: 'theirs' });
    await open(page, `${word}\n`, [{ hash: 'two' }], [there, there, there]);
    for (const decline of [() => page.keyboard.press('Escape'), () => dialog(page).getByRole('button', { name: 'Cancel' }).click()]) {
      await button(page, 'Save As…').click();
      await expect(dialog(page)).toBeVisible();
      await expect(dialog(page)).toHaveAccessibleName(`${name} already exists. Replace it?`);
      // Isolated by markup, not by invisible characters.
      await expect(dialog(page).locator('bdi.code')).toHaveText(name);
      await expect(dialog(page).getByRole('button', { name: 'Cancel' })).toBeFocused();
      // Nothing behind the question can be changed or saved.
      for (const code of ['KeyS', 'KeyZ', 'KeyN']) await press(page, code, 'x');
      await decline();
      await expect(dialog(page)).toHaveCount(0);
      await expect(button(page, 'Save As…')).toBeFocused();
      await expect(page.locator('#document-name')).toHaveText(name);
    }
    expect((await calls(page)).filter(({ command }) => command === 'document_save')).toEqual([]);
    await button(page, 'Save As…').click();
    await dialog(page).getByRole('button', { name: 'Replace' }).click();
    await expect(message(page)).toHaveText('Saved');
    // Exactly the file that was asked about. One that has changed since is refused.
    expect(await last(page)).toEqual({ command: 'document_save', args: { path: `/b/${name}`, text: `${word}\n`, expectedHash: 'theirs', replace: true } });
  });

  test(`Save As over the open file itself still expects what was opened: ${name}`, async ({ page }) => {
    await open(page, `${word}\n`, [{ hash: 'two' }], [target(`/a/${name}`, { hash: 'changed outside', isCurrent: true })]);
    await button(page, 'Save As…').click();
    await expect(message(page)).toHaveText('Saved');
    expect((await last(page))!.args.expectedHash).toBe('one');
  });

  test(`a save that could not be remembered is still a save, and says so: ${name}`, async ({ page }) => {
    await open(page, `${word}\n`, [{ hash: 'two', notRecorded: '/data/saved-files.json: damaged' }, { hash: 'three' }]);
    expect(await saved(page)).toBe(`${word}\n`);
    await expect(alert(page)).toHaveText('Saved, but not remembered as a file of yours: /data/saved-files.json: damaged');
    await saved(page);
    expect((await last(page))!.args.expectedHash).toBe('two');
  });

  for (const [kind, text, expected] of [
    ['no front matter', `\ufeff2024\r\n\r\n${word}\r\n`, `\ufeff---\r\nlang: ${language}\r\n---\r\n\r\n2024\r\n\r\n${word}\r\n`],
    ['front matter', `---\r\ntitle: '${word}' # x\r\n---\r\n\r\n2024\r\n`, `---\r\ntitle: '${word}' # x\r\nlang: ${language}\r\n---\r\n\r\n2024\r\n`],
  ] as const) test(`the language adds one line, and is undone and redone: ${label}, ${kind}`, async ({ page }) => {
    await open(page, text, [1, 2, 3].map((hash) => ({ hash: `${hash}` })));
    await caret(page, '2024');
    await page.keyboard.type('x');
    await page.keyboard.press('Backspace');
    const number = canvas(page).locator('p[data-kind=paragraph]').first();
    await expect(number).toHaveCSS('direction', 'ltr');

    // Declining changes nothing, either way.
    for (const decline of [() => page.keyboard.press('Escape'), () => dialog(page).getByRole('button', { name: 'Cancel' }).click()]) {
      await button(page, 'Language').click();
      await decline();
      await expect(dialog(page)).toHaveCount(0);
      await expect(unsaved(page)).toBeHidden();
    }
    await button(page, 'Language').click();
    await dialog(page).getByRole('button', { name: label }).click();
    await expect(message(page)).toHaveText(`Language set to ${label}`);
    await expect(number).toHaveCSS('direction', 'rtl');
    await expect(button(page, 'Language')).toHaveAttribute('aria-disabled', 'true');
    expect(await saved(page)).toBe(expected);

    await press(page, 'KeyZ', 'z');
    await expect(number).toHaveCSS('direction', 'ltr');
    await expect(number).toHaveText('2024');
    expect(await saved(page)).toBe(text);
    await press(page, 'KeyZ', 'Z', { shiftKey: true });
    await expect(number).toHaveCSS('direction', 'rtl');
    expect(await saved(page)).toBe(expected);
    // The added block is held like any other.
    await caret(page, '2024');
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.press('Backspace');
    await expect(canvas(page).locator('[data-raw]')).toHaveCount(1);
  });

  test(`with broken front matter the language is unavailable, says why, and comes back: ${label}`, async ({ page }) => {
    await open(page, `---\ntitle: "${word}\n---\n\n${word}\n`);
    await expect(button(page, 'Language')).toHaveAttribute('aria-disabled', 'true');
    await button(page, 'Language').focus();
    await page.keyboard.press('Enter');
    await expect(alert(page)).toHaveText(/^The front matter is not valid YAML, near line 2/);
    await expect(dialog(page)).toHaveCount(0);
    await expect(unsaved(page)).toBeHidden();
    await caret(page, `"${word}`);
    await page.keyboard.type('"');
    await expect(button(page, 'Language')).toHaveAttribute('aria-disabled', 'false');
  });
}

test('without a document, Save As and Language do nothing', async ({ page }) => {
  await start(page, []);
  for (const name of ['Save As…', 'Language']) await expect(button(page, name)).toBeDisabled();
  for (const key of ['ד', 'س']) await press(page, 'KeyS', key, { shiftKey: true });
  expect(await calls(page)).toEqual([]);
});
