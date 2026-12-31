import { expect, test, type Page } from '@playwright/test';
import cases from '../../fixtures/rtl/direction-cases.json' with { type: 'json' };
import { calls, canvas, caret, fixture, press, saved, start } from '../harness/window';

async function show(page: Page, text: string, projectMetadata: string[] = []) {
  await start(page, [{ path: '/a.qmd', text, hash: 'one', projectMetadata }], [{ hash: 'two' }, { hash: 'three' }]);
  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page.locator('#message')).toHaveText(/^Opened/);
}
const paragraph = (page: Page, i = 0) => canvas(page).locator('p[data-kind=paragraph]').nth(i);

/** Each line of a raw block, with the side of the block it starts on. */
const sides = (page: Page, i = 0) => canvas(page).locator('[data-raw][data-kind=source]').nth(i).evaluate((block) => {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  const { left, right } = block.getBoundingClientRect();
  const lines: [string, string][] = [];
  let fresh = true;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    [...node.textContent!].reduce((at, character) => {
      if (character === '\n') fresh = true;
      else {
        const range = document.createRange();
        range.setStart(node, at);
        range.setEnd(node, at + character.length);
        const box = range.getBoundingClientRect();
        if (fresh) lines.push(['', '']);
        const line = lines.at(-1)!;
        line[0] += character;
        // The line hugs the side it starts on, and is always shorter than the block.
        if (box.left - left < 40) line[1] = 'ltr';
        if (right - box.right < 40) line[1] = 'rtl';
        fresh = false;
      }
      return at + character.length;
    }, 0);
  }
  return lines;
});

const written = { citation: '@said1978', code: '`x`', math: '$x$', note: '^[Smith]' };
for (const { name, own, container, document, runs, expected } of cases) {
  test(`shared direction case: ${name}`, async ({ page }) => {
    const text = runs.map((run) => ('text' in run ? run.text! : written[run.kind as keyof typeof written])).join('');
    const front = document ? `---\ndir: ${document}\n---\n\n` : '';
    // A div that only sets the direction of one paragraph is the paragraph's own.
    if (own === 'auto' && (text || !container)) {
      await show(page, front + (container ? `::: {dir="${container}"}\n${text}\n:::` : text));
      await expect(paragraph(page)).toHaveAttribute('dir', expected);
      return;
    }
    // A heading has its own in its attributes.
    const block = own === 'auto' ? text : `# ${text} {dir="${own}"}`;
    await show(page, `${front}::: {dir="${container}"}\n${block}\n:::`);
    expect((await sides(page))[1]).toEqual([block, expected]);
  });
}

for (const [language, script, word, height] of [['Hebrew', 'he', 'שלום', 1.72], ['Arabic', 'ar', 'مرحبا', 1.85]] as const) {
  test(`direction follows the text as it is typed, deleted and undone: ${language}`, async ({ page }) => {
    const text = `2024 — Smith ${word}\n\n2024\n`;
    await show(page, text);
    await expect(paragraph(page)).toHaveAttribute('dir', 'ltr');
    await caret(page, 'Smith');
    for (let i = 0; i < 5; i += 1) await page.keyboard.press('Backspace');
    await expect(paragraph(page)).toHaveAttribute('dir', 'rtl');
    await expect(paragraph(page)).toHaveAttribute('data-script', script);
    await page.keyboard.type('S');
    await expect(paragraph(page)).toHaveAttribute('dir', 'ltr');
    await page.keyboard.press('Backspace');
    expect(await saved(page)).toBe(`2024 —  ${word}\n\n2024\n`);
    await press(page, 'KeyZ', 'z');
    await expect(paragraph(page, 1)).toHaveAttribute('dir', 'ltr');
    await caret(page, '2024 —', 'before');
    await page.keyboard.type(word[0]!);
    await expect(paragraph(page)).toHaveAttribute('dir', 'rtl');
  });

  test(`each script has its own line height, whatever is cited in it: ${language}`, async ({ page }) => {
    await show(page, `${word} [@said1978] Smith\n\nSmith ${word}\n\n2024\n`, [`lang: ${script}`]);
    for (const [i, expected] of [height, 1.65, height].entries()) {
      const shown = await paragraph(page, i).evaluate((p) => parseFloat(getComputedStyle(p).lineHeight) / parseFloat(getComputedStyle(p).fontSize));
      expect(shown).toBeCloseTo(expected, 2);
    }
  });

  test(`a paragraph with no letters follows the front matter, then the project: ${language}`, async ({ page }) => {
    await show(page, `---\nlang: en\n---\n\n2024\n\nSmith ${word}\n`, [`lang: ${script}`]);
    await expect(paragraph(page)).toHaveAttribute('dir', 'ltr');
    await caret(page, 'lang: en');
    for (let i = 0; i < 8; i += 1) await page.keyboard.press('Backspace');
    await expect(paragraph(page)).toHaveAttribute('dir', 'rtl');
    await page.keyboard.type("dir: 'ltr'");
    await expect(paragraph(page)).toHaveAttribute('dir', 'ltr');
    await expect(paragraph(page, 1)).toHaveAttribute('dir', 'ltr');
  });

  test(`explicit directions in raw blocks win over their text, in every quoting style: ${language}`, async ({ page }) => {
    await show(page, [
      "::: {dir='rtl'}", 'English inside.', '', '- 12', '', ':::: {.a dir=ltr lang="en"}', `${word}.`, '::::', '', 'After.', `$x$ {#eq-a}`, ':::', '',
      `## ${word} {dir=ltr}`, '', '## English {#a dir="rtl"}', '', `## 12 {#sec-a} ${word}`, '', `- ${word}`, 'a. 12', `[^note]: ${word}`, `a. ${word}`, '',
    ].join('\n'));
    expect(await sides(page)).toEqual([
      ["::: {dir='rtl'}", 'ltr'], ['English inside.', 'rtl'], ['- 12', 'rtl'], [':::: {.a dir=ltr lang="en"}', 'ltr'], [`${word}.`, 'ltr'], ['::::', 'ltr'],
      ['After.', 'rtl'], ['$x$ {#eq-a}', 'rtl'], [':::', 'ltr'],
    ]);
    expect(await sides(page, 1)).toEqual([[`## ${word} {dir=ltr}`, 'ltr']]);
    expect(await sides(page, 2)).toEqual([['## English {#a dir="rtl"}', 'rtl']]);
    expect(await sides(page, 4)).toEqual([[`- ${word}`, 'rtl'], ['a. 12', 'ltr'], [`[^note]: ${word}`, 'rtl'], [`a. ${word}`, 'rtl']]);
  });

  test(`attributes, spans and task boxes in raw blocks are read for what they are: ${language}`, async ({ page }) => {
    await show(page, [
      `::: {.callout-note title="${word} 1: x" dir="rtl"}`, 'English inside.', ':::', '', `## ${word} [English]{dir=ltr}`, '', `## English [${word}]{dir="rtl"}`, '',
      `- [x] ${word}`, `- [X] ${word} [Smith!]{dir='ltr'} ${word}`, `- ^[@said1978 ${word}] ${word}`, '',
    ].join('\n'));
    expect((await sides(page)).map(([, side]) => side)).toEqual(['ltr', 'rtl', 'ltr']);
    expect((await sides(page, 1))[0]![1]).toBe('rtl');
    expect((await sides(page, 2))[0]![1]).toBe('ltr');
    expect((await sides(page, 3)).map(([, side]) => side)).toEqual(['rtl', 'rtl', 'rtl']);
    await expect(canvas(page).locator('[data-raw] bdi', { hasText: '[Smith!]' })).toHaveCSS('direction', 'ltr');
  });

  test(`a footnote runs the way its own text does: ${language}`, async ({ page }) => {
    await show(page, `Smith^[@said1978 ${word}]\n\n${word}^[Smith ${word}]\n`);
    await expect(paragraph(page).locator('bdi')).toHaveAttribute('dir', 'rtl');
    await expect(paragraph(page, 1).locator('bdi')).toHaveAttribute('dir', 'ltr');
  });

  test(`raw lines with no letters follow the document, and code stays left to right: ${language}`, async ({ page }) => {
    await show(page, `- 12\n\n{{< pagebreak >}}\n\n[@smith]: 12\n- @smith 12\n\n- Smith ${word}\n`, [`lang: ${script}`]);
    expect(await sides(page)).toEqual([['- 12', 'rtl']]);
    expect(await sides(page, 1)).toEqual([['{{< pagebreak >}}', 'ltr']]);
    expect((await sides(page, 2))[1]).toEqual(['- @smith 12', 'rtl']);
    expect(await sides(page, 3)).toEqual([[`- Smith ${word}`, 'ltr']]);
  });

  test(`constructs don't reorder the text around them: ${language}`, async ({ page }) => {
    await show(page, `${word} [@a, 45], ${word} \`f(x)\`! ${word} [S!]{dir="ltr"} ${word} [see @a].\n`);
    const built = canvas(page).locator('p [data-protected]');
    for (const shown of await built.all()) await expect(shown).toHaveCSS('unicode-bidi', 'isolate');
    await expect(built.nth(2)).toHaveAttribute('dir', 'ltr');
    // Read from the right, each piece comes after the one before it, and so does the mark that follows a construct.
    const xs = await paragraph(page).evaluate((p) => [...p.childNodes].filter((node) => node.textContent!.trim()).flatMap((node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      const whole = range.getBoundingClientRect();
      if (node.nodeType !== Node.TEXT_NODE) return [whole.x];
      const at = node.textContent!.search(/\S/);
      range.setStart(node, at);
      range.setEnd(node, at + 1);
      return [range.getBoundingClientRect().x];
    }));
    expect(xs).toHaveLength(9);
    expect(xs).toEqual([...xs].sort((a, b) => b - a));
  });

  test(`a composition changes no direction until it is committed: ${language}`, async ({ page }) => {
    await show(page, `2024\n\n- 12\n`);
    await caret(page, '2024');
    await paragraph(page).evaluate((p) => {
      const seen: string[] = ((window as any).seen = []);
      new MutationObserver((list) => seen.push(...list.map(({ target }) => (target as Element).getAttribute('dir')!))).observe(p, { attributes: true, attributeFilter: ['dir'] });
    });
    const client = await page.context().newCDPSession(page);
    for (const text of [word.slice(0, 1), word]) await client.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
    await page.waitForTimeout(100);
    await expect(paragraph(page)).toHaveAttribute('dir', 'ltr');
    await client.send('Input.insertText', { text: word });
    // With no other key pressed.
    await expect(paragraph(page)).toHaveAttribute('dir', 'rtl');
    expect(await page.evaluate(() => (window as any).seen)).toEqual(['rtl']);
    expect(await saved(page)).toBe(`2024${word}\n\n- 12\n`);
  });
}

const SHOWN: [string, string, string] = ['Auto', 'Right-to-left', 'Left-to-right'];
const control = (page: Page, name: string) => page.getByRole('group', { name: 'Text direction' }).getByRole('button', { name });
const pressed = async (page: Page, name: string) => {
  for (const other of SHOWN) await expect(control(page, other)).toHaveAttribute('aria-pressed', String(other === name));
};
/** Selects from the start of one word to the end of another. */
async function select(page: Page, first: string, last = first) {
  await canvas(page).locator('.ProseMirror').focus();
  await canvas(page).evaluate((root, words) => {
    const places = words.map((word) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const at = walker.currentNode.textContent!.indexOf(word);
        if (at !== -1) return { node: walker.currentNode, at, end: at + word.length };
      }
      throw new Error(`not shown: ${word}`);
    });
    getSelection()!.setBaseAndExtent(places[0]!.node, places[0]!.at, places[1]!.node, places[1]!.end);
  }, [first, last]);
  await page.waitForTimeout(50);
}

for (const [language, word, other, [rtlKey, ltrKey]] of [
  ['Hebrew', 'שלום', 'עולם', ['ג', 'ש']], ['Arabic', 'مرحبا', 'العالم', ['ي', 'ش']],
] as const) {
  test(`the direction of a paragraph is set by physical key and by button: ${language}`, async ({ page }) => {
    const source = `Smith ${word}\r\n\r\n${other}\r\n`;
    await show(page, source);
    await expect(control(page, 'Auto')).toBeEnabled();
    await caret(page, 'Smith');
    await pressed(page, 'Auto');
    expect(await press(page, 'KeyD', rtlKey, { shiftKey: true })).toBe(true);
    await expect(paragraph(page)).toHaveCSS('direction', 'rtl');
    await expect(paragraph(page, 1)).toHaveCSS('direction', 'rtl');
    await pressed(page, 'Right-to-left');
    expect(await saved(page)).toBe(`::: {dir="rtl"}\r\nSmith ${word}\r\n:::\r\n\r\n${other}\r\n`);
    await page.keyboard.type('!');
    await expect(paragraph(page)).toHaveText(`Smith! ${word}`);
    await page.keyboard.press('Backspace');
    await press(page, 'KeyA', ltrKey, { ctrlKey: false, metaKey: true, shiftKey: true });
    await expect(paragraph(page)).toHaveCSS('direction', 'ltr');
    await pressed(page, 'Left-to-right');
    await control(page, 'Auto').click();
    await pressed(page, 'Auto');
    await expect(canvas(page).locator('.ProseMirror')).toBeFocused();
    expect(await saved(page)).toBe(source);
  });

  test(`one undo takes back the direction of every selected paragraph, and nothing typed: ${language}`, async ({ page }) => {
    await show(page, `a\n\n${word}\n\n${other}\n`);
    await caret(page, 'a');
    await page.keyboard.type('b');
    await select(page, 'ab', word);
    await press(page, 'KeyA', ltrKey, { shiftKey: true });
    await page.keyboard.press('ArrowRight');
    await page.keyboard.type('c');
    expect(await saved(page)).toBe(`::: {dir="ltr"}\nab\n:::\n\n::: {dir="ltr"}\n${word}c\n:::\n\n${other}\n`);
    await press(page, 'KeyZ', 'z');
    await expect(paragraph(page, 1)).toHaveText(word);
    await expect(paragraph(page, 1)).toHaveCSS('direction', 'ltr');
    await press(page, 'KeyZ', 'z');
    await expect(paragraph(page, 1)).toHaveCSS('direction', 'rtl');
    expect(await saved(page)).toBe(`ab\n\n${word}\n\n${other}\n`);
  });

  test(`a phrase is set apart as one span, changed and freed again: ${language}`, async ({ page }) => {
    await show(page, `Smith ${word}, C\\# ${other} end.\n`);
    await select(page, word, 'C#');
    await control(page, 'Right-to-left').click();
    const span = canvas(page).locator('p bdi');
    await expect(span).toHaveText(`[${word}, C\\#]{dir="rtl"}`);
    await expect(span).toHaveCSS('direction', 'rtl');
    await pressed(page, 'Right-to-left');
    await press(page, 'KeyA', ltrKey, { shiftKey: true });
    await expect(span).toHaveCSS('direction', 'ltr');
    await expect(span).toHaveCount(1);
    expect(await saved(page)).toBe(`Smith [${word}, C\\#]{dir="ltr"} ${other} end.\n`);
    await control(page, 'Auto').click();
    await expect(span).toHaveCount(0);
    expect(await saved(page)).toBe(`Smith ${word}, C\\# ${other} end.\n`);
  });

  test(`a paragraph in a raw div gets its own div, keeps the caret, and a list says why not: ${language}`, async ({ page }) => {
    await show(page, `::: {.note}\nSmith\n\n${word}\n:::\n\n- ${other}\n`);
    await caret(page, word);
    await press(page, 'KeyA', ltrKey, { shiftKey: true });
    await pressed(page, 'Left-to-right');
    expect((await sides(page)).slice(3)).toEqual([[word, 'ltr'], [':::', 'ltr'], [':::', 'ltr']]);
    await page.keyboard.type('x');
    expect(await saved(page)).toBe(`::: {.note}\nSmith\n\n::: {dir="ltr"}\n${word}x\n:::\n:::\n\n- ${other}\n`);
    await caret(page, other);
    await press(page, 'KeyA', ltrKey, { shiftKey: true });
    await expect(page.locator('#message')).toContainText('Direction can be set on paragraphs');
  });

  test(`pasting keeps the editor's own directions, and takes none from elsewhere: ${language}`, async ({ page }) => {
    await show(page, `${word}\n\nb\n`);
    await caret(page, word);
    await press(page, 'KeyA', ltrKey, { shiftKey: true });
    const paste = (markup: string) => canvas(page).locator('.ProseMirror').evaluate((editor, markup) => {
      const data = new DataTransfer();
      data.setData('text/html', markup);
      editor.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    }, markup);
    await caret(page, 'b');
    await paste(`<p dir="rtl">x</p><p dir="rtl">y</p>`);
    expect(await saved(page)).toBe(`::: {dir="ltr"}\n${word}\n:::\n\nbx\n\ny\n`);
    await paste(`<p>1</p><p data-direction="rtl">z</p>`);
    expect(await saved(page)).toBe(`::: {dir="ltr"}\n${word}\n:::\n\nbx\n\ny1\n\n::: {dir="rtl"}\nz\n:::\n`);
  });
}

for (const name of ['directional-divs', 'directional-spans', 'direction-metadata', 'headings', 'bidi-controls', 'fidelity-he', 'fidelity-ar']) {
  test(`opening, looking and saving writes no direction: ${name}`, async ({ page }) => {
    await show(page, fixture(name), ['dir: rtl\nlang: he']);
    await canvas(page).locator('.ProseMirror').focus();
    for (const key of ['ArrowDown', 'End', 'ArrowLeft']) await page.keyboard.press(key);
    await expect(page.locator('#unsaved')).toBeHidden();
    expect(await saved(page)).toBe(fixture(name));
    expect((await calls(page)).length).toBe(2);
  });
}
