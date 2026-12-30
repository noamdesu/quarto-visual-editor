import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

interface Call { command: string; args: any }

/** Mocked IPC: each open takes the next answer. A string is a refusal, null a cancelled dialog. */
async function start(page: Page, opens: unknown[], saves: unknown[] = []) {
  await page.addInitScript(({ opens, saves }) => {
    const calls: unknown[] = ((window as any).calls = []);
    const answer = (value: unknown) => {
      if (typeof value === 'string') throw value;
      return value;
    };
    (window as any).__TAURI_INTERNALS__ = {
      invoke: async (command: string, args: unknown) => {
        if (command === 'settings_get') return { quartoPath: null };
        if (command === 'environment_check') throw 'not part of this test';
        calls.push({ command, args });
        return answer(command === 'document_open' ? opens.shift() : saves.shift());
      },
    };
  }, { opens, saves });
  await page.goto('/');
}
const calls = (page: Page): Promise<Call[]> => page.evaluate(() => (window as any).calls);

/** A key press as the browser reports it under another keyboard layout. */
const press = (page: Page, code: string, key: string) =>
  page.evaluate(([code, key]) => {
    const event = new KeyboardEvent('keydown', { code, key, ctrlKey: true, bubbles: true, cancelable: true });
    (document.activeElement ?? document.body).dispatchEvent(event);
    return event.defaultPrevented;
  }, [code, key]);

const canvas = (page: Page) => page.getByRole('region', { name: 'Document' });
const fixture = (name: string) => readFileSync(`fixtures/corpus/${name}.qmd`, 'utf8');

const layouts = [
  { layout: 'Hebrew', o: 'ם', s: 'ד', path: '/מחקר/פרק א.qmd', name: 'פרק א.qmd', text: fixture('crlf-he'), shown: 'פסקה אחת' },
  { layout: 'Arabic', o: 'خ', s: 'س', path: '/بحث/فصل١.qmd', name: 'فصل١.qmd', text: fixture('crlf-ar'), shown: 'فقرة واحدة' },
  { layout: 'English', o: 'o', s: 's', path: '/work/bom.qmd', name: 'bom.qmd', text: fixture('bom'), shown: 'Text after' },
];
for (const { layout, o, s, path, name, text, shown } of layouts) {
  test(`opens and saves the exact text with a ${layout} keyboard`, async ({ page }) => {
    await start(page, [{ path, text, hash: 'one' }], [{ hash: 'two' }, { hash: 'three' }]);
    expect(await press(page, 'KeyO', o)).toBe(true);
    await expect(canvas(page)).toContainText(shown);
    await expect(page.locator('#document-name')).toHaveText(name);
    // On screen the extension follows the name, whatever the name's script.
    const [first, last] = await page.locator('#document-name').evaluate((shown) => {
      const x = (offset: number) => {
        const walker = document.createTreeWalker(shown, NodeFilter.SHOW_TEXT);
        const range = document.createRange();
        for (let node = walker.nextNode(); node; offset -= node.textContent!.length, node = walker.nextNode()) {
          if (offset >= node.textContent!.length) continue;
          range.setStart(node, offset);
          range.setEnd(node, offset + 1);
          return range.getBoundingClientRect().x;
        }
        throw new Error('no such character');
      };
      return [x(0), x(shown.textContent!.length - 1)];
    });
    expect(last).toBeGreaterThan(first!);

    expect(await press(page, 'KeyS', s)).toBe(true);
    await expect(page.locator('#message')).toHaveText('Saved');
    await press(page, 'KeyS', s);
    await expect.poll(async () => (await calls(page)).length).toBe(3);
    expect(await calls(page)).toEqual([
      { command: 'document_open', args: {} },
      { command: 'document_save', args: { path, text, expectedHash: 'one' } },
      { command: 'document_save', args: { path, text, expectedHash: 'two' } },
    ]);
  });
}

test('the letter alone decides nothing: another physical key is not a shortcut', async ({ page }) => {
  await start(page, []);
  for (const key of ['o', 'ם', 'خ']) expect(await press(page, 'KeyX', key)).toBe(false);
  expect(await calls(page)).toEqual([]);
});

for (const language of ['he', 'ar']) {
  test(`each block shows its source in a readable direction: ${language}`, async ({ page }) => {
    await start(page, [{ path: '/a.qmd', text: fixture(`fidelity-${language}`), hash: 'one' }]);
    await page.getByRole('button', { name: 'Open' }).click();
    const paragraph = canvas(page).locator('[data-kind=paragraph]');
    await expect(paragraph).toHaveCount(1);
    await expect(paragraph).toHaveCSS('direction', 'rtl');
    await expect(canvas(page).locator('[data-kind=metadata]')).toHaveCSS('direction', 'ltr');
    await expect(canvas(page).locator('[data-kind=code]')).toHaveCSS('direction', 'ltr');
    await expect(canvas(page).locator('[data-kind=source]').first()).toHaveText('- first\n- second');
    // Read-only for now: nothing the user types may look as if it were saved.
    await expect(canvas(page).locator('[contenteditable=true]')).toHaveCount(0);
  });
}

for (const { name, other, text } of [{ name: 'ראשון.qmd', other: 'שני.qmd', text: 'שלום' }, { name: 'أول.qmd', other: 'ثان.qmd', text: 'مرحبا' }]) {
  test(`cancelling the dialog, or a failed open, keeps the open document: ${name}`, async ({ page }) => {
    await start(page, [{ path: `/a/${name}`, text, hash: 'one' }, null, `/b/${other}: this file is not UTF-8 text`]);
    const open = page.getByRole('button', { name: 'Open' });
    await open.click();
    await expect(canvas(page)).toContainText(text);
    await open.click();
    await expect.poll(async () => (await calls(page)).length).toBe(2);
    await expect(page.getByRole('alert')).toBeEmpty();
    await open.click();
    await expect(page.getByRole('alert')).toHaveText(`/b/${other}: this file is not UTF-8 text`);
    await expect(canvas(page)).toContainText(text);
    await expect(page.locator('#document-name')).toHaveText(name);
  });

  test(`a refused save says why, and a later save still expects the opened file: ${name}`, async ({ page }) => {
    const refusal = `/${name}: not saved, because this file was changed outside the editor`;
    await start(page, [{ path: `/${name}`, text, hash: 'one' }], [refusal, { hash: 'two' }]);
    await page.getByRole('button', { name: 'Open' }).click();
    await expect(canvas(page)).toContainText(text);
    await press(page, 'KeyS', 's');
    const alert = page.getByRole('alert');
    await expect(alert).toHaveText(refusal);
    // The English sentence stays left to right, with the path isolated inside it.
    await expect(alert).not.toHaveCSS('unicode-bidi', 'plaintext');
    await expect(alert.locator('bdi.code')).toHaveText(`/${name}`);
    await expect(page.locator('#message')).toBeEmpty();
    await press(page, 'KeyS', 's');
    await expect(page.locator('#message')).toHaveText('Saved');
    await expect(alert).toBeEmpty();
    expect((await calls(page)).slice(1).map((c) => c.args.expectedHash)).toEqual(['one', 'one']);
  });
}

test('nothing is saved before a document is open', async ({ page }) => {
  await start(page, []);
  await expect(page.getByRole('toolbar').getByRole('button', { name: 'Save' })).toBeDisabled();
  for (const key of ['ד', 'س']) expect(await press(page, 'KeyS', key)).toBe(true);
  expect(await calls(page)).toEqual([]);
});

for (const path of ['/פרק.qmd', '/فصل.qmd']) test(`the environment report steps aside for ${path} and stays reachable`, async ({ page }) => {
  await start(page, [{ path, text: 'x', hash: 'one' }]);
  await expect(page.locator('#report')).toBeVisible();
  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page.locator('#report')).toBeHidden();
  await page.getByText('Environment').click();
  await expect(page.locator('#report')).toBeVisible();
});
