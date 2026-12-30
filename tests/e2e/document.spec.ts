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
    // Line breaks show. toHaveText would accept a space in their place.
    for (const shown of await canvas(page).locator('[data-kind], [data-protected]').all()) await expect(shown).toHaveCSS('white-space', 'pre-wrap');
    // Read-only for now: nothing the user types there may look as if it were saved.
    for (const block of await canvas(page).locator('pre').all()) await expect(block).toHaveAttribute('contenteditable', 'false');
  });
}

/** Puts the caret beside `word` in the document, as a click there does. */
async function caret(page: Page, word: string, side: 'before' | 'after' = 'after') {
  await canvas(page).locator('.ProseMirror').focus();
  await canvas(page).evaluate((root, [word, side]) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const at = walker.currentNode.textContent!.indexOf(word!);
      if (at !== -1) return getSelection()!.collapse(walker.currentNode, side === 'after' ? at + word!.length : at);
    }
    throw new Error(`not shown: ${word}`);
  }, [word, side]);
}
const saved = async (page: Page): Promise<string> => {
  await press(page, 'KeyS', 's');
  await expect(page.locator('#message')).toHaveText('Saved');
  return (await calls(page)).filter(({ command }) => command === 'document_save').at(-1)!.args.text;
};
const unsaved = (page: Page) => page.getByRole('img', { name: 'Unsaved changes' });

const paragraphs = [
  { language: 'Hebrew', text: 'שָׁלוֹם עולם,\r\nשורה [@smith2020] כאן.\r\n\r\nשנייה', first: 'עולם', typed: ' טוב', second: 'שנייה' },
  { language: 'Arabic', text: 'مرحبًا بكم،\r\nسطر [@smith2020] هنا.\r\n\r\nثانية', first: 'بكم', typed: ' جميعا', second: 'ثانية' },
];
for (const { language, text, first, typed, second } of paragraphs) {
  const open = async (page: Page, saves = [{ hash: 'two' }, { hash: 'three' }]) => {
    await start(page, [{ path: '/a.qmd', text, hash: 'one' }, { path: '/b.qmd', text: 'x', hash: 'b' }], saves);
    await page.getByRole('button', { name: 'Open' }).click();
    await expect(canvas(page)).toContainText(second);
  };

  test(`typing changes one line, and the mark follows it: ${language}`, async ({ page }) => {
    await open(page);
    await expect(unsaved(page)).toBeHidden();
    await caret(page, first);
    await page.keyboard.type(typed);
    await expect(unsaved(page)).toBeVisible();
    expect(await saved(page)).toBe(text.replace(first, first + typed));
    await expect(unsaved(page)).toBeHidden();
    // Typing the change away again differs from the file as it is now.
    for (const _ of typed) await page.keyboard.press('Backspace');
    await expect(unsaved(page)).toBeVisible();
    await expect(page.locator('#message')).toBeEmpty();
    expect(await saved(page)).toBe(text);
  });

  test(`Enter splits, Backspace joins, and a deleted paragraph takes its blank line along: ${language}`, async ({ page }) => {
    await open(page);
    await caret(page, first, 'before');
    await page.keyboard.press('Enter');
    expect(await saved(page)).toBe(text.replace(` ${first}`, `\r\n\r\n${first}`));
    await page.keyboard.press('Backspace');
    await expect(unsaved(page)).toBeVisible();
    await caret(page, second);
    for (const _ of second) await page.keyboard.press('Backspace');
    await page.keyboard.press('Backspace');
    await expect(canvas(page).locator('p')).toHaveCount(1);
    expect(await saved(page)).toBe(text.slice(0, text.indexOf('\r\n\r\n')));
  });

  test(`a citation can't be typed into, and goes only on a second key press: ${language}`, async ({ page }) => {
    await open(page);
    const citation = canvas(page).locator('[data-protected]');
    await expect(citation).toHaveText('[@smith2020]');
    await expect(citation).toHaveAttribute('contenteditable', 'false');
    // It doesn't decide the paragraph's direction, or mix with the text around it.
    await expect(citation).toHaveCSS('unicode-bidi', 'isolate');
    const [, after] = text.split('[@smith2020]');
    await caret(page, after!.slice(0, 3), 'before');
    await page.keyboard.press('Backspace');
    await expect(citation).toHaveClass(/ProseMirror-selectednode/);
    await expect(unsaved(page)).toBeHidden();
    await page.keyboard.press('Backspace');
    await expect(citation).toHaveCount(0);
    expect(await saved(page)).toBe(text.replace('[@smith2020]', ''));
  });

  test(`unsaved changes are not lost by opening another file: ${language}`, async ({ page }) => {
    await open(page);
    await caret(page, first);
    await page.keyboard.type(typed);
    await page.getByRole('button', { name: 'Open' }).click();
    await expect(page.getByRole('alert')).toHaveText('Save your changes before opening another document');
    await expect(canvas(page)).toContainText(first + typed);
    await saved(page);
    await page.getByRole('button', { name: 'Open' }).click();
    await expect(page.locator('#document-name')).toHaveText('b.qmd');
  });

  test(`what is typed while a save is under way stays marked: ${language}`, async ({ page }) => {
    await open(page);
    await caret(page, first);
    await page.keyboard.type(typed);
    // The answer comes after more typing.
    await page.evaluate(() => {
      const internals = (window as any).__TAURI_INTERNALS__;
      const { invoke } = internals;
      internals.invoke = async (...args: unknown[]) => {
        await new Promise((done) => { (window as any).answer = done; });
        return invoke(...args);
      };
    });
    await press(page, 'KeyS', 's');
    await page.keyboard.type('!');
    await page.evaluate(() => (window as any).answer());
    await expect(page.locator('#message')).toHaveText('Saved');
    await expect(unsaved(page)).toBeVisible();
  });

  test(`text is pasted as text, and a copied citation stays one: ${language}`, async ({ page }) => {
    await open(page);
    const paste = (data: Record<string, string>) => page.evaluate((data) => {
      const clipboardData = new DataTransfer();
      for (const [type, value] of Object.entries(data)) clipboardData.setData(type, value);
      document.activeElement!.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
    }, data);
    await caret(page, second);
    await paste({ 'text/plain': ` *${first}*\nb\n\nc` });
    expect(await saved(page)).toBe(`${text} \\*${first}\\*\r\nb\r\n\r\nc`);
    const copied = await page.evaluate(async () => {
      const root = document.querySelector('.ProseMirror')!;
      const noticed = new Promise((done) => document.addEventListener('selectionchange', done, { once: true }));
      getSelection()!.selectAllChildren(root.querySelector('p')!);
      await noticed;
      const clipboardData = new DataTransfer();
      root.dispatchEvent(new ClipboardEvent('copy', { clipboardData, bubbles: true, cancelable: true }));
      return { 'text/html': clipboardData.getData('text/html'), 'text/plain': clipboardData.getData('text/plain') };
    });
    expect(copied['text/plain']).toContain('[@smith2020]');
    await caret(page, 'c');
    await paste(copied);
    await expect(canvas(page).locator('[data-protected]')).toHaveCount(2);
    expect(await saved(page)).toContain(`c${text.slice(0, text.indexOf('\r\n\r\n'))}`);
  });
}

for (const language of ['he', 'ar']) {
  test(`blocks that can't be edited yet survive selecting and deleting everything: ${language}`, async ({ page }) => {
    const text = fixture(`fidelity-${language}`);
    await start(page, [{ path: '/a.qmd', text, hash: 'one' }], [{ hash: 'two' }]);
    await page.getByRole('button', { name: 'Open' }).click();
    await canvas(page).locator('p').click();
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Backspace');
    await page.keyboard.type('x');
    await expect(canvas(page).locator('pre')).toHaveCount(5);
    expect(await saved(page)).toBe(text);
  });
}

for (const [language, word] of [['Hebrew', 'שלום'], ['Arabic', 'مرحبا']]) {
  test(`constructs take and give direction by their kind: ${language}`, async ({ page }) => {
    const text = `**${word}** Smith\n\n\`${word}\` Smith\n\n[@smith] ${word}\n\n$x$ ${word}`;
    await start(page, [{ path: '/a.qmd', text, hash: 'one' }]);
    await page.getByRole('button', { name: 'Open' }).click();
    // Formatted text counts towards its paragraph's direction. Citations, code and math don't.
    for (const [i, direction] of ['rtl', 'ltr', 'rtl', 'rtl'].entries()) {
      await expect(canvas(page).locator('p').nth(i)).toHaveCSS('direction', direction);
    }
    await expect(canvas(page).locator('[data-protected]').nth(1)).toHaveCSS('direction', 'ltr');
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
