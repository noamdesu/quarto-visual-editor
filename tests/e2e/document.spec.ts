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
  test(`raw blocks survive selecting and deleting everything: ${language}`, async ({ page }) => {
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

const raws = [
  { language: 'Hebrew', word: 'שלום', typed: ' עולם', prose: 'פסקה' },
  { language: 'Arabic', word: 'مرحبا', typed: ' بكم', prose: 'فقرة' },
];
for (const { language, word, typed, prose } of raws) {
  const show = async (page: Page, text: string) => {
    await start(page, [{ path: '/a.qmd', text, hash: 'one' }], [{ hash: 'two' }, { hash: 'three' }]);
    await page.getByRole('button', { name: 'Open' }).click();
    await expect(page.locator('#message')).toHaveText(/^Opened/);
  };

  test(`a raw block is marked, named and edited in place: ${language}`, async ({ page }) => {
    const text = `${prose}\r\n\r\n::: {.custom  a='1'}\r\n*${word}*\r\n:::\r\n\r\n\`\`\`{r}\r\nx <- "${word}"\r\n\`\`\`\r\n`;
    await show(page, text);
    const div = canvas(page).getByRole('group', { name: 'Raw block: Markdown', exact: true });
    await expect(canvas(page).getByRole('group', { name: 'Raw block: code', exact: true })).toHaveCount(1);
    // Seen as well as heard.
    expect(await div.evaluate((block) => getComputedStyle(block, '::before').content)).toContain('Raw block: Markdown');
    await caret(page, `*${word}`);
    await page.keyboard.type(`${typed}_x_`);
    await page.keyboard.press('Enter');
    await page.keyboard.type('- a');
    await page.keyboard.press('Shift+Enter');
    await page.keyboard.type('b');
    await expect(div).toContainText(`*${word}${typed}_x_\n- a\nb*`);
    expect(await saved(page)).toBe(text.replace(`*${word}`, `*${word}${typed}_x_\r\n- a\r\nb`));
  });

  test(`the keyboard goes in and out of raw blocks, and starts a paragraph after one: ${language}`, async ({ page }) => {
    await show(page, `${prose}\n\n- ${word}\n- b\n`);
    await caret(page, prose);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Home');
    await page.keyboard.type('x');
    // Neither key joins a raw block to its neighbour. They step over the edge.
    for (let i = 0; i < 2; i += 1) await page.keyboard.press('Backspace');
    await page.keyboard.type('y');
    await page.keyboard.press('Delete');
    await page.keyboard.type('z');
    await expect(canvas(page).locator('pre')).toHaveText(`z- ${word}\n- b`);
    await page.keyboard.press('Control+Enter');
    await page.keyboard.type('new');
    expect(await saved(page)).toBe(`${prose}y\n\nz- ${word}\n- b\n\nnew\n`);
    // The whole way back: an empty paragraph goes, and the caret lands in the block.
    for (let i = 0; i < 4; i += 1) await page.keyboard.press('Backspace');
    await page.keyboard.type('!');
    await expect(canvas(page).locator('p')).toHaveCount(1);
    expect(await saved(page)).toBe(`${prose}y\n\nz- ${word}\n- b!\n`);
  });

  test(`code, raw Typst and math inside a raw block stay left to right, and prose keeps its own direction: ${language}`, async ({ page }) => {
    const code = [`# ${word} (1)`, `"${word}" + a[1]`];
    const lines = ['::: {.a}', `${word} world.`, '', '```{=typst}', ...code, '```', '$$', `"${word}" = x`, '$$', `- ${word} $${word} + 1$ end.`, `world ${word}.`,
      `- @smith ${word}.`, `[@smith, p. 1] ${word}.`, `${word} $a +`, `b = ${word}$ ${word}.`, `${word} world $$`, `${word} + x`, `$$ world.`, ':::'];
    await show(page, lines.join('\n'));
    // Where each line starts and ends on the screen says which direction it runs in.
    const runs = await canvas(page).locator('pre').evaluate((block) => {
      const text = block.textContent!;
      const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
      const places: DOMRect[] = [];
      while (walker.nextNode()) for (let i = 0; i < walker.currentNode.textContent!.length; i += 1) {
        const range = document.createRange();
        range.setStart(walker.currentNode, i);
        range.setEnd(walker.currentNode, i + 1);
        places.push(range.getBoundingClientRect());
      }
      let at = 0;
      return text.split('\n').map((line) => {
        const [first, last] = [places[at], places[at + line.length - 1]];
        at += line.length + 1;
        return line.length > 1 ? [line, first!.x < last!.x ? 'ltr' : 'rtl'] : [line, ''];
      });
    });
    const rtl = new Set([`${word} world.`, `- ${word} $${word} + 1$ end.`, `- @smith ${word}.`, `[@smith, p. 1] ${word}.`, `${word} $a +`, `b = ${word}$ ${word}.`, `${word} world $$`]);
    expect(runs).toEqual(lines.map((line) => [line, line === '' ? '' : rtl.has(line) ? 'rtl' : 'ltr']));
    await expect(canvas(page).locator('pre bdi', { hasText: `$${word} + 1$` })).toHaveCSS('direction', 'ltr');
  });

  test(`a broken file opens with a warning that leads to the block, and saves unchanged: ${language}`, async ({ page }) => {
    const text = `---\r\ntitle: "${word}\r\n---\r\n\r\n${prose}\r\n\r\n::: {.note}\r\n${word}\r\n\r\nend`;
    await show(page, text);
    await expect(page.getByRole('status')).toHaveText('Opened with 2 warnings');
    const list = page.getByRole('region', { name: 'Warnings' });
    await expect(list.getByRole('button')).toHaveText([/^The front matter is not valid YAML, near line 2: /, /^This ::: block is never closed/]);
    await expect(canvas(page).getByRole('group', { name: /^Raw block: Markdown\. Warning: This ::: block is never closed/ })).toHaveCount(1);
    expect(await saved(page)).toBe(text);

    // By keyboard alone: from the text to the list, and from the list to the block.
    await canvas(page).locator('.ProseMirror').focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(list.getByRole('button').nth(1)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(canvas(page).locator('.ProseMirror')).toBeFocused();
    await page.keyboard.type('x');
    await expect(canvas(page).locator('pre').nth(1)).toHaveText(`x::: {.note}\n${word}\n\nend`);
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');
    await page.keyboard.type(':::');
    await expect(list.getByRole('button')).toHaveCount(1);
    // A warning that comes up while typing is announced.
    await page.keyboard.press('Backspace');
    await expect(page.getByRole('status')).toHaveText('2 warnings');
    await page.keyboard.type(':');
    await expect(page.getByRole('status')).toBeEmpty();
    await caret(page, `"${word}`);
    await page.keyboard.type('"');
    await expect(list).toBeHidden();
    expect(await saved(page)).toBe(`${text.replace(`"${word}`, `"${word}"`)}\r\n:::`);
  });

  test(`composed text is kept in a raw block: ${language}`, async ({ page }) => {
    await show(page, `- ${word} $x$ end\n`);
    await caret(page, word);
    const client = await page.context().newCDPSession(page);
    for (const text of ['`', '`a', '`a`']) await client.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
    await client.send('Input.insertText', { text: '`a`' });
    await page.keyboard.type('!');
    // The code found in it is set apart once the composition is over.
    await expect(canvas(page).locator('pre bdi')).toHaveText(['`a`', '$x$']);
    expect(await saved(page)).toBe(`- ${word}\`a\`! $x$ end\n`);
  });

  test(`lines copied out of a raw block keep their line breaks: ${language}`, async ({ page }) => {
    await show(page, `${prose} [@smith2020]\n\n- ${word}\n- b\n`);
    const copied = await page.evaluate(async () => {
      const root = document.querySelector('.ProseMirror')!;
      const noticed = new Promise((done) => document.addEventListener('selectionchange', done, { once: true }));
      getSelection()!.selectAllChildren(root.querySelector('pre')!);
      await noticed;
      const clipboardData = new DataTransfer();
      root.dispatchEvent(new ClipboardEvent('copy', { clipboardData, bubbles: true, cancelable: true }));
      return clipboardData.getData('text/html');
    });
    await caret(page, prose);
    await page.evaluate((html) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData('text/html', html);
      document.activeElement!.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
    }, copied);
    expect(await saved(page)).toBe(`${prose}- ${word}\n\\- b [@smith2020]\n\n- ${word}\n- b\n`);
  });

  test(`a citation dragged into a raw block becomes its text: ${language}`, async ({ page }) => {
    await show(page, `${prose} [@smith2020]\n\n- ${word}\n- b\n`);
    // The whole paragraph moves, held by its citation.
    const [from, to] = [await canvas(page).locator('[data-protected]').boundingBox(), await canvas(page).locator('pre').boundingBox()];
    await canvas(page).locator('p').click({ clickCount: 3 });
    await page.mouse.move(from!.x + 10, from!.y + 10);
    await page.mouse.down();
    // A drag starts only after a few small moves.
    await page.mouse.move(from!.x + 20, from!.y + 20, { steps: 3 });
    await page.mouse.move(to!.x + 60, to!.y + to!.height - 20, { steps: 5 });
    await page.mouse.up();
    await expect(canvas(page).locator('[data-protected]')).toHaveCount(0);
    await expect(canvas(page).locator('pre')).toHaveText(`- ${word}\n- b${prose} [@smith2020]`);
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
