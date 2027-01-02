import { expect, test, type Page } from '@playwright/test';
import { canvas, caret, menu, press, saved, start } from '../harness/window';

const show = (page: Page, text: string, system: 'Linux x86_64' | 'Win32' | 'MacIntel' = 'Linux x86_64') =>
  start(page, [], [{ hash: 'b' }, { hash: 'c' }, { hash: 'd' }, { hash: 'e' }], [], { path: '/tmp/a.qmd', text, hash: 'a' }, system);
const heading = (page: Page, level: number, name?: string) => canvas(page).getByRole('heading', { level, ...(name !== undefined && { name, exact: true }) });
const style = (page: Page) => page.getByRole('combobox', { name: 'Style' });

for (const [language, script, word, other, side, far, height] of [['Hebrew', 'he', 'כותרת', 'פסקה', 'rtl', 'ltr', 1.72], ['Arabic', 'ar', 'عنوان', 'فقرة', 'rtl', 'ltr', 1.85]] as const) {
  test(`headings look like headings and are announced with their level: ${language}`, async ({ page }) => {
    await show(page, `${[1, 2, 3, 4, 5, 6].map((level) => `${'#'.repeat(level)} ${word} ${level} {#s${level}}`).join('\n\n')}\n\n${other}\n`);
    const sizes: number[] = [];
    for (const level of [1, 2, 3, 4, 5, 6]) {
      await expect(heading(page, level)).toHaveText(`${word} ${level}`);
      await expect(heading(page, level)).toHaveCSS('direction', side);
      await expect(heading(page, level)).toHaveAttribute('data-script', script);
      await expect(heading(page, level)).toHaveJSProperty('tagName', 'P'); // After any other block, WebKitGTK's lines are off by a character.
      const [size, weight, leading] = await heading(page, level).evaluate((shown) => [getComputedStyle(shown)].flatMap((style) =>
        [parseFloat(style.fontSize), Number(style.fontWeight), parseFloat(style.lineHeight) / parseFloat(style.fontSize)]));
      expect(leading).toBeCloseTo(height, 2); // Below its own line height, the marks of a script collide.
      expect(weight).toBeGreaterThanOrEqual(600);
      sizes.push(size!);
    }
    expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
    expect(new Set(sizes.slice(0, 4)).size).toBe(4);
    await expect(canvas(page)).not.toContainText('#');
  });

  test(`each heading takes its direction from its text, or from the one set on it: ${language}`, async ({ page }) => {
    const text = `---\nlang: ${script}\n---\n\n# Smith ${word}\n\n# ${word} Smith\n\n# ${word} {dir="${far}"}\n\n# 12\n`;
    await show(page, text);
    const sides = () => canvas(page).getByRole('heading').evaluateAll((all) => all.map((one) => getComputedStyle(one).direction));
    expect(await sides()).toEqual(['ltr', side, far, side]);
    await caret(page, 'Smith', 'before');
    await page.keyboard.type(word[0]!);
    expect(await sides()).toEqual([side, side, far, side]);
    await canvas(page).getByRole('heading').nth(2).click();
    await page.keyboard.press('End');
    await page.keyboard.type('!');
    expect(await saved(page)).toBe(text.replace('# Smith', `# ${word[0]}Smith`).replace(`${word} {`, `${word}! {`));
  });

  test(`a paragraph becomes a heading and is turned back from the toolbar, which shows the level at the caret: ${language}`, async ({ page }) => {
    const text = `${word}\n\n#### ${other}\n\n- x\n`;
    await show(page, text);
    await expect(style(page).locator('option')).toHaveText(['Normal text', 'Heading 1', 'Heading 2', 'Heading 3', 'Heading 4', 'Heading 5', 'Heading 6']);
    await caret(page, other);
    await expect(style(page)).toHaveValue('4');
    await caret(page, 'x');
    await expect(style(page)).toHaveValue('');
    await caret(page, word);
    await expect(style(page)).toHaveValue('0');
    for (const level of [1, 2, 3, 4, 5, 6]) {
      await style(page).selectOption(`Heading ${level}`);
      await expect(heading(page, level, word)).toBeVisible();
      await expect(style(page)).toHaveValue(String(level));
    }
    await canvas(page).locator('.ProseMirror').focus();
    await page.keyboard.type('!');
    expect(await saved(page)).toBe(text.replace(word, `###### ${word}!`));
    await style(page).selectOption('Normal text');
    expect(await saved(page)).toBe(text.replace(word, `${word}!`));
    // Each is a step of its own, the typing too.
    await press(page, 'KeyZ', 'z');
    await expect(heading(page, 6, `${word}!`)).toBeVisible();
    await press(page, 'KeyZ', 'z');
    await expect(heading(page, 6, word)).toBeVisible();
    await press(page, 'KeyZ', 'z');
    await expect(heading(page, 5, word)).toBeVisible();
    await press(page, 'KeyZ', 'Z', { shiftKey: true });
    await expect(heading(page, 6, word)).toBeVisible();
    for (let i = 0; i < 6; i += 1) await press(page, 'KeyZ', 'z');
    expect(await saved(page)).toBe(text);
  });

  for (const [system, keys, title] of [['Linux x86_64', { ctrlKey: true }, 'Ctrl+Alt+1'], ['Win32', { ctrlKey: true }, 'Ctrl+Alt+1'], ['MacIntel', { ctrlKey: false, metaKey: true }, '⌥⌘1']] as const) {
    test(`the keys and the menu do the same: ${language}, ${system}`, async ({ page }) => {
      await show(page, `${word}\n`, system);
      await expect(style(page)).toHaveAttribute('title', new RegExp(title.replaceAll('+', '\\+')));
      await caret(page, word);
      // The key's own character depends on the layout.
      for (const [digit, level] of [['1', 1], ['2', 2]] as const) {
        expect(await press(page, `Digit${digit}`, '¡', { ...keys, altKey: true })).toBe(true);
        await expect(heading(page, level, word)).toBeVisible();
      }
      expect(await press(page, 'Digit0', 'º', { ...keys, altKey: true })).toBe(true);
      await expect(canvas(page).getByRole('heading')).toHaveCount(0);
      for (const level of [1, 2, 3, 4, 5, 6]) {
        await menu(page, `heading-${level}`);
        await expect(heading(page, level, word)).toBeVisible();
      }
      await menu(page, 'normal-text');
      await expect(canvas(page).getByRole('heading')).toHaveCount(0);
    });
  }

  test(`AltGr still types: ${language}`, async ({ page }) => {
    await show(page, `${word}\n`);
    await caret(page, word);
    // On a French keyboard it gives @ on 0. Windows reports it with Ctrl and Alt.
    expect(await press(page, 'Digit0', '@', { altKey: true, modifierAltGraph: true })).toBe(false);
    expect(await press(page, 'Digit1', '¹', { altKey: true, modifierAltGraph: true })).toBe(false);
    await expect(canvas(page).getByRole('heading')).toHaveCount(0);
    expect(await press(page, 'Digit1', '1', { altKey: true })).toBe(true);
    await expect(heading(page, 1)).toBeVisible();
  });

  test(`Enter at the end starts a paragraph, and in the middle the attributes stay with the first half: ${language}`, async ({ page }) => {
    await show(page, `## ${word} ${other} {#a dir="ltr"}\n`);
    await caret(page, other);
    await page.keyboard.press('Enter');
    await page.keyboard.type('x');
    expect(await saved(page)).toBe(`## ${word} ${other} {#a dir="ltr"}\n\nx\n`);
    await press(page, 'KeyZ', 'z');
    await caret(page, other, 'before');
    await page.keyboard.press('Enter');
    expect((await saved(page)).split('\n').slice(0, 3)).toEqual([`## ${word} {#a dir="ltr"}`, '', `## ${other} {dir="ltr"}`]);
  });

  test(`Enter in an empty heading gives it up: ${language}`, async ({ page }) => {
    await show(page, `${word}\n`);
    await caret(page, word);
    await page.keyboard.press('Enter');
    await style(page).selectOption('Heading 2');
    await expect(heading(page, 2)).toHaveCount(1);
    await canvas(page).locator('.ProseMirror').focus();
    await page.keyboard.press('Enter');
    await expect(heading(page, 2)).toHaveCount(0);
    await page.keyboard.type(other);
    expect(await saved(page)).toBe(`${word}\n\n${other}\n`);
  });

  test(`Enter at the start of a heading makes room above it: ${language}`, async ({ page }) => {
    await show(page, `## ${word} {#a}\n`);
    await caret(page, word, 'before');
    await page.keyboard.press('Enter');
    await expect(heading(page, 2, word)).toBeVisible();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.type('x');
    expect(await saved(page)).toBe(`x\n\n## ${word} {#a}\n`);
  });

  test(`Backspace at the start makes it a paragraph, and then joins it: ${language}`, async ({ page }) => {
    await show(page, `${other}\n\n## ${word}\n`);
    await caret(page, word, 'before');
    await page.keyboard.press('Backspace');
    await expect(canvas(page).getByRole('heading')).toHaveCount(0);
    expect(await saved(page)).toBe(`${other}\n\n${word}\n`);
    await press(page, 'KeyZ', 'z');
    expect(await saved(page)).toBe(`${other}\n\n## ${word}\n`);
    await caret(page, word, 'before');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Backspace');
    expect(await saved(page)).toBe(`${other}${word}\n`);
  });

  test(`what is typed in a heading stays as typed: ${language}`, async ({ page }) => {
    await show(page, `# ${word}\n`);
    await caret(page, word);
    await page.keyboard.type(' # *a* {#b .c} [d](e) "f ##');
    await expect(heading(page, 1)).toHaveText(`${word} # *a* {#b .c} [d](e) "f ##`);
    expect(await saved(page)).toBe(`# ${word} # \\*a\\* \\{#b .c\\} \\[d\\](e) \\"f ##\n`);
  });

  test(`headings are copied and pasted as headings: ${language}`, async ({ page }) => {
    await show(page, `## ${word} {#a .b dir="ltr"}\n\n${other}\n`);
    const clip = (type: 'copy' | 'cut') => page.evaluate((type) => {
      const clipboardData = new DataTransfer();
      document.activeElement!.dispatchEvent(new ClipboardEvent(type, { clipboardData, bubbles: true, cancelable: true }));
      return clipboardData.getData('text/html');
    }, type);
    const paste = (html: string) => page.evaluate((html) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData('text/html', html);
      document.activeElement!.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
    }, html);
    await heading(page, 2).click({ clickCount: 3 });
    const html = await clip('copy');
    expect(html).toMatch(/<h2[ >]/);
    await caret(page, other);
    await page.keyboard.press('Enter');
    await paste(html);
    // A name belongs to one place. The copy gets the rest.
    expect(await saved(page)).toBe(`## ${word} {#a .b dir="ltr"}\n\n${other}\n\n## ${word} {.b dir="ltr"}\n`);
    await press(page, 'KeyZ', 'z');
    await heading(page, 2).click({ clickCount: 3 });
    const cut = await clip('cut');
    await caret(page, other);
    await page.keyboard.press('Enter');
    await paste(cut);
    expect(await saved(page)).toContain(`${other}\n\n## ${word} {#a .b dir="ltr"}\n`);
    // From another page, where nothing vouches for the attributes.
    await page.keyboard.press('Enter');
    await paste(`<h3 data-attributes="{=html}">${word}</h3><p>x</p>`);
    expect(await saved(page)).toMatch(new RegExp(`### ${word}\n\nx`));
    // The same way in works for attributes that are in order.
    await press(page, 'KeyZ', 'z');
    await page.keyboard.press('Enter');
    await paste(`<h3 data-attributes="{.c}">${word}</h3><p>x</p>`);
    expect(await saved(page)).toMatch(new RegExp(`### ${word} \\{\\.c\\}\n\nx`));
  });

  test(`a composition in a heading goes on, and no style is set during it: ${language}`, async ({ page }) => {
    await show(page, `# ${word}\n`);
    await caret(page, word);
    const client = await page.context().newCDPSession(page);
    await client.send('Input.imeSetComposition', { text: other, selectionStart: other.length, selectionEnd: other.length });
    await menu(page, 'heading-3');
    await expect(heading(page, 1, word + other)).toBeVisible();
    await client.send('Input.insertText', { text: other });
    expect(await saved(page)).toBe(`# ${word}${other}\n`);
    await menu(page, 'heading-3');
    await expect(heading(page, 3, word + other)).toBeVisible();
  });
}

test('before a document opens there is no style to choose', async ({ page }) => {
  await start(page, []);
  await expect(style(page)).toBeDisabled();
});

for (const letter of ['א', 'أ']) {
  test(`the keyboard can go through the styles without leaving the list: ${letter}`, async ({ page }) => {
    await show(page, `${letter}\n`);
    await caret(page, letter);
    await style(page).focus();
    // As a closed list does on Windows and Linux.
    await style(page).evaluate((list: HTMLSelectElement) => { list.value = '1'; list.dispatchEvent(new Event('change', { bubbles: true })); });
    await expect(heading(page, 1)).toBeVisible();
    await expect(style(page)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(canvas(page).locator('.ProseMirror')).toBeFocused();
  });
}

for (const [language, word, other] of [['Hebrew', 'כותרת', 'פסקה'], ['Arabic', 'عنوان', 'فقرة']] as const) {
  test(`a heading that is dragged elsewhere keeps its name: ${language}`, async ({ page }) => {
    await show(page, `## ${word} {#a .b}\n\n${other}\n\nx\n`);
    await caret(page, other);
    await page.keyboard.press('Enter');
    await heading(page, 2).click({ clickCount: 3 });
    await heading(page, 2).evaluate((from) => {
      const dataTransfer = new DataTransfer();
      const to = [...document.querySelectorAll('.ProseMirror p')].find((p) => !p.textContent)!;
      const at = (element: Element, end = false) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const { left, right, top, height } = range.getBoundingClientRect();
        return { bubbles: true, cancelable: true, dataTransfer, clientX: end ? left + 1 : (left + right) / 2, clientY: top + height / 2 };
      };
      from.dispatchEvent(new DragEvent('dragstart', at(from)));
      to.dispatchEvent(new DragEvent('drop', at(to, true)));
    });
    expect(await saved(page)).toBe(`${other}\n\n## ${word} {#a .b}\n\nx\n`);
  });
}

for (const [language, word, other] of [['Hebrew', 'כותרת', 'פסקה'], ['Arabic', 'عنوان', 'فقرة']] as const) {
  test(`an edit elsewhere leaves names that the file has twice: ${language}`, async ({ page }) => {
    const text = `# ${word} {#a}\n\n# {#a}\n\n${other}\n`;
    await show(page, text);
    await caret(page, other);
    await page.keyboard.type('!');
    expect(await saved(page)).toBe(text.replace(other, `${other}!`));
  });

  test(`a name that another heading took meanwhile isn't given twice: ${language}`, async ({ page }) => {
    await show(page, `# ${word} {#a .b}\n\n${other}\n`);
    await caret(page, word);
    await style(page).selectOption('Normal text');
    await canvas(page).locator('.ProseMirror').focus();
    await caret(page, word.slice(0, 2));
    await page.keyboard.press('Enter');
    await style(page).selectOption('Heading 1');
    await caret(page, word.slice(0, 2), 'before');
    await style(page).selectOption('Heading 1');
    expect((await saved(page)).match(/#a/g)).toHaveLength(1);
  });
}
