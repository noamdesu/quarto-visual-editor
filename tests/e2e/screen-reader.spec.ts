/**
 * WebKitGTK's faults with screen readers that the markup has to avoid. Chromium doesn't have them, so these check the
 * markup only. With Orca in the real window: tab to the direction buttons, and arrow through a raw block.
 */
import { expect, test } from '@playwright/test';
import { canvas, start } from '../harness/window';

for (const [language, word] of [['Hebrew', 'שלום'], ['Arabic', 'مرحبا']] as const) {
  test(`a raw block's label is inline on a line of its own, so the caret after it is reported: ${language}`, async ({ page }) => {
    await start(page, [], [], [], { path: `/tmp/${word}.qmd`, text: `${word}\n\n- ${word}\n- b\n\n::: {.note}\n${word}\n`, hash: 'h' });
    const blocks = canvas(page).locator('[data-raw]');
    await expect(blocks).toHaveCount(2);
    for (const block of await blocks.all()) {
      const [display, label, text] = await block.evaluate((pre, word) => {
        const range = document.createRange();
        const walker = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) if ((walker.currentNode as Text).data.includes(word)) break;
        range.selectNodeContents(walker.currentNode);
        return [getComputedStyle(pre, '::before').display, pre.getBoundingClientRect().top, range.getBoundingClientRect().top];
      }, word);
      expect(display).toBe('inline');
      await expect(block).toHaveJSProperty('tagName', 'P'); // After any other block, WebKitGTK's lines are off by a character.
      expect(text - label).toBeGreaterThan(20); // The text starts below the label.
    }
  });
}

test('no blank text lies between the controls, because WebKit crashes when asked about it in a flex group', async ({ page }) => {
  await start(page, []);
  const blank = await page.locator('#app').evaluate((app) => {
    const walker = document.createTreeWalker(app, NodeFilter.SHOW_TEXT);
    const found: string[] = [];
    while (walker.nextNode()) {
      const { parentElement, data } = walker.currentNode as Text & { parentElement: HTMLElement };
      if (!data.trim() && getComputedStyle(parentElement).display.includes('flex')) found.push(parentElement.id || parentElement.tagName);
    }
    return found;
  });
  expect(blank).toEqual([]);
});

for (const [language, word] of [['Hebrew', 'שלום'], ['Arabic', 'مرحبا']] as const) {
  test(`a raw block is still copied as preformatted text: ${language}`, async ({ page }) => {
    await start(page, [], [], [], { path: `/tmp/${word}.qmd`, text: `- ${word}\n- b\n`, hash: 'h' });
    await canvas(page).locator('[data-raw]').click();
    await page.keyboard.press('ControlOrMeta+A');
    await expect.poll(() => page.evaluate(() => getSelection()!.toString())).toContain(word);
    const html = await canvas(page).locator('[contenteditable=true]').evaluate((root) => {
      const data = new DataTransfer();
      root.dispatchEvent(new ClipboardEvent('copy', { clipboardData: data, bubbles: true, cancelable: true }));
      return data.getData('text/html');
    });
    expect(html).toMatch(new RegExp(`<pre[^>]*>- ${word}\\n- b</pre>`));
  });
}

for (const [language, word] of [['Hebrew', 'שלום'], ['Arabic', 'مرحبا']] as const) {
  test(`the image beside a citation at the edge of a paragraph is hidden, because WebKit crashes when asked about text after it: ${language}`, async ({ page }) => {
    await start(page, [], [], [], { path: `/tmp/${word}.qmd`, text: `${word} [@a]\n\n- S\n`, hash: 'h' });
    const image = canvas(page).locator('img.ProseMirror-separator').first();
    await expect(image).toHaveCSS('visibility', 'hidden');
    await expect(image).toHaveCSS('display', 'inline'); // With no box, the arrow keys skip the paragraph in WebKitGTK.
  });
}

test('the direction buttons are toggle buttons before a document opens, because WebKit keeps the kind it sees first', async ({ page }) => {
  await start(page, []);
  for (const button of await page.locator('#direction button').all()) await expect(button).toHaveAttribute('aria-pressed', 'false');
});
