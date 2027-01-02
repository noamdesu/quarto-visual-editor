/** What makes the window part of a desktop app: the system's menu and shortcuts, quitting, and nothing of a browser. */
import { expect, test, type Page } from '@playwright/test';
import { calls, canvas, caret, close, closed, compose, hold, menu, press, quit, start } from '../harness/window';

const cases = [
  { language: 'Hebrew', path: '/מחקר/פרק א.qmd', text: 'שלום עולם\n', word: 'עולם', typed: ' טוב', keys: { KeyS: 'ד', KeyN: 'מ', KeyA: 'ש', KeyD: 'ג', KeyY: 'ט', KeyZ: 'ז' } },
  { language: 'Arabic', path: '/بحث/فصل١.qmd', text: 'مرحبا بكم\n', word: 'بكم', typed: ' جميعا', keys: { KeyS: 'س', KeyN: 'ى', KeyA: 'ش', KeyD: 'ي', KeyY: 'غ', KeyZ: 'ئ' } },
];

for (const { language, path, text, word, typed, keys } of cases) {
  const edited = text.replace(word, word + typed);
  const show = async (page: Page, system?: 'MacIntel' | 'Win32') => {
    await start(page, [], [{ hash: 'two' }, { hash: 'three' }], [], { path, text, hash: 'one' }, system);
    await expect(page.locator('#message')).toHaveText('Opened');
  };
  const edit = async (page: Page) => {
    await caret(page, word);
    await page.keyboard.type(typed);
    await expect(page.locator('#unsaved')).toBeVisible();
  };
  const commands = async (page: Page) => (await calls(page)).map(({ command }) => command);

  test(`the menu does what the buttons do: ${language}`, async ({ page }) => {
    await show(page);
    await edit(page);
    await menu(page, 'undo');
    await expect(canvas(page)).not.toContainText(typed);
    await menu(page, 'redo');
    await expect(canvas(page)).toContainText(edited.trim());
    await menu(page, 'save');
    await expect(page.locator('#message')).toHaveText('Saved');
    await menu(page, 'ltr');
    await expect(page.getByRole('button', { name: 'Left-to-right' })).toHaveAttribute('aria-pressed', 'true');
    await menu(page, 'rtl');
    await expect(page.getByRole('button', { name: 'Right-to-left' })).toHaveAttribute('aria-pressed', 'true');
    await menu(page, 'auto');
    await expect(page.getByRole('button', { name: 'Auto' })).toHaveAttribute('aria-pressed', 'true');
    await menu(page, 'save-as');
    await expect.poll(() => commands(page)).toEqual(['document_save', 'document_save_target']);
    await menu(page, 'new-window');
    await expect.poll(() => commands(page)).toEqual(['document_save', 'document_save_target', 'window_open']);
    await menu(page, 'open');
    await expect.poll(async () => (await commands(page)).at(-1)).toBe('document_open');
    await menu(page, 'language');
    await expect(page.getByRole('dialog')).toContainText('Which language');
    // Nothing behind a question can be reached.
    await menu(page, 'new');
    await menu(page, 'undo');
    await page.keyboard.press('Escape');
    await expect(canvas(page)).toContainText(edited.trim());
    await menu(page, 'new');
    await expect(page.locator('#document-name')).toHaveText('Untitled');
  });

  test(`Undo and Redo in the menu follow the caret into a text field: ${language}`, async ({ page }) => {
    await show(page);
    await edit(page);
    await page.locator('#environment').evaluate((panel: HTMLDetailsElement) => { panel.open = true; });
    const field = page.locator('#quarto-path');
    await field.focus();
    await page.keyboard.type(`/${word}`);
    await menu(page, 'undo');
    await expect(field).not.toHaveValue(`/${word}`);
    await menu(page, 'redo');
    await expect(field).toHaveValue(`/${word}`);
    await expect(canvas(page)).toContainText(edited.trim());
  });

  test(`macOS has its own shortcuts, by the position of the key: ${language}`, async ({ page }) => {
    await show(page, 'MacIntel');
    await edit(page);
    const command = { ctrlKey: false, metaKey: true };
    await press(page, 'KeyZ', keys.KeyZ, command);
    await expect(canvas(page)).not.toContainText(typed);
    await press(page, 'KeyZ', keys.KeyZ, { ...command, shiftKey: true });
    await expect(canvas(page)).toContainText(edited.trim());
    // Control moves the caret and edits text there.
    for (const code of ['KeyN', 'KeyO', 'KeyS', 'KeyY', 'KeyZ']) expect(await press(page, code, 'x')).toBe(false);
    expect(await commands(page)).toEqual([]);
    await press(page, 'KeyS', keys.KeyS, command);
    await expect(page.locator('#message')).toHaveText('Saved');
    await press(page, 'KeyA', keys.KeyA, { ...command, shiftKey: true });
    await expect(page.getByRole('button', { name: 'Left-to-right' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'Save As…' })).toHaveAttribute('title', '⇧⌘S');
    await expect(page.getByRole('button', { name: 'Save As…' })).toHaveAttribute('aria-keyshortcuts', 'Meta+Shift+S');
  });

  test(`Windows and Linux use Ctrl, and leave the Windows key alone: ${language}`, async ({ page }) => {
    await show(page, 'Win32');
    await edit(page);
    await press(page, 'KeyZ', keys.KeyZ);
    await expect(canvas(page)).not.toContainText(typed);
    await press(page, 'KeyY', keys.KeyY);
    await expect(canvas(page)).toContainText(edited.trim());
    expect(await press(page, 'KeyS', keys.KeyS, { ctrlKey: false, metaKey: true })).toBe(false);
    await expect(page.getByRole('button', { name: 'Save As…' })).toHaveAttribute('title', 'Ctrl+Shift+S');
    await expect(page.getByRole('button', { name: 'Save As…' })).toHaveAttribute('aria-keyshortcuts', 'Control+Shift+S');
  });

  const prompt = (page: Page) => page.getByRole('dialog');
  const choose = (page: Page, label: string) => prompt(page).getByRole('button', { name: label, exact: true }).click();
  /** What the window told the desktop side about quitting. */
  const answers = async (page: Page) => (await calls(page)).filter(({ command }) => command === 'window_quit').map(({ args }) => args.answer);

  test(`a window without unsaved changes lets the app quit, and stays until it does: ${language}`, async ({ page }) => {
    await show(page);
    await quit(page, 1);
    await expect.poll(() => answers(page)).toEqual(['ready']);
    await expect(prompt(page)).toHaveCount(0);
    expect(await closed(page)).toBe(false);
  });

  test(`quitting asks about unsaved changes, and Cancel keeps the app: ${language}`, async ({ page }) => {
    await show(page);
    await edit(page);
    await quit(page, 1);
    await expect(prompt(page)).toHaveAccessibleName('Save your changes before quitting?');
    await choose(page, 'Cancel');
    await expect.poll(() => answers(page)).toEqual(['asking', 'stay']);
    await page.keyboard.type('!');
    await expect(canvas(page)).toContainText(`${edited.trim()}!`);
  });

  test(`discarding holds for one attempt to quit, and only for the text it was about: ${language}`, async ({ page }) => {
    await show(page);
    await edit(page);
    await quit(page, 1);
    await choose(page, 'Discard');
    await expect.poll(() => answers(page)).toEqual(['asking', 'ready']);
    // Asked again once the other windows have answered.
    await quit(page, 1);
    await expect.poll(() => answers(page)).toEqual(['asking', 'ready', 'ready']);
    await page.keyboard.type('!');
    await quit(page, 1);
    await choose(page, 'Discard');
    await expect.poll(() => answers(page)).toEqual(['asking', 'ready', 'ready', 'asking', 'ready']);
    // Another window kept the app, and later the user quits again.
    await quit(page, 2);
    await expect(prompt(page)).toHaveCount(1);
    await expect(canvas(page)).toContainText(`${edited.trim()}!`);
  });

  test(`saving before quitting writes the file, and a failed save keeps the app: ${language}`, async ({ page }) => {
    await start(page, [], ['no', { hash: 'two' }], [], { path, text, hash: 'one' });
    await expect(page.locator('#message')).toHaveText('Opened');
    await caret(page, word);
    await compose(page, typed);
    await quit(page, 1);
    await choose(page, 'Save');
    await expect(page.getByRole('alert')).toHaveText('no');
    await expect.poll(() => answers(page)).toEqual(['asking', 'stay']);
    await quit(page, 2);
    await choose(page, 'Save');
    await expect.poll(() => answers(page)).toEqual(['asking', 'stay', 'asking', 'ready']);
    expect((await calls(page)).filter(({ command }) => command === 'document_save').at(-1)!.args).toEqual({ path, text: edited, expectedHash: 'one' });
  });

  test(`quitting waits for a save under way, also when the window is closed meanwhile: ${language}`, async ({ page }) => {
    await show(page);
    await edit(page);
    const { held, release } = await hold(page, 'document_save');
    await menu(page, 'save');
    await held();
    await quit(page, 1);
    await close(page);
    // The user can change the other windows while this one waits, so it says so, and they are asked again.
    await expect.poll(() => answers(page)).toEqual(['asking']);
    await release();
    await expect.poll(() => answers(page)).toEqual(['asking', 'ready']);
    expect(await closed(page)).toBe(false);
  });

  test(`an open question has to be answered before the app can quit: ${language}`, async ({ page }) => {
    await show(page);
    await menu(page, 'language');
    await expect(prompt(page)).toHaveCount(1);
    await quit(page, 1);
    await expect.poll(() => answers(page)).toEqual(['stay']);
    await expect(prompt(page)).toHaveCount(1);
  });

  test(`a right click never shows the web engine's menu, and in text asks for the system's: ${language}`, async ({ page }) => {
    await show(page);
    await edit(page);
    const shown = (selector: string) => page.locator(selector).first().evaluate((element) =>
      element.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })));
    for (const selector of ['main', 'header', '#message', 'body']) expect(await shown(selector)).toBe(false);
    expect(await commands(page)).toEqual([]);
    for (const selector of ['.ProseMirror p', '#quarto-path']) expect(await shown(selector)).toBe(false);
    expect(await commands(page)).toEqual(['window_text_menu', 'window_text_menu']);
  });

  test(`on macOS a right click in text shows the menu that every text there has: ${language}`, async ({ page }) => {
    await show(page, 'MacIntel');
    const shown = (selector: string) => page.locator(selector).first().evaluate((element) =>
      element.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })));
    expect([await shown('.ProseMirror p'), await shown('main')]).toEqual([true, false]);
    expect(await commands(page)).toEqual([]);
  });

  test(`a dropped file or link opens nothing, and dropped text only lands in the document: ${language}`, async ({ page }) => {
    await show(page);
    /** Whether the web engine is left to do with the drop what it wants. */
    const allowed = (selector: string, type: 'file' | 'link' | 'text') => page.locator(selector).first().evaluate((element, [type, word]) => {
      const dataTransfer = new DataTransfer();
      if (type === 'file') dataTransfer.items.add(new File([word!], `${word}.html`, { type: 'text/html' }));
      else dataTransfer.setData(type === 'link' ? 'text/uri-list' : 'text/plain', type === 'link' ? 'https://example.com/' : word!);
      return ['dragover', 'drop'].map((name) => element.dispatchEvent(new DragEvent(name, { bubbles: true, cancelable: true, dataTransfer })));
    }, [type, word]);
    for (const type of ['file', 'link', 'text'] as const) expect(await allowed('main', type)).toEqual([false, false]);
    expect(await allowed('.ProseMirror p', 'file')).toEqual([false, false]);
    await expect(canvas(page)).toHaveText(text.trim());
    await expect(page.locator('#unsaved')).toBeHidden();
    await page.locator('.ProseMirror p').evaluate((element, word) => {
      const dataTransfer = new DataTransfer();
      dataTransfer.setData('text/plain', word);
      const { x, y, height } = element.getBoundingClientRect();
      element.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer, clientX: x + 2, clientY: y + height / 2 }));
    }, `${typed}!`);
    await expect(canvas(page)).toContainText(`${typed}!`);
  });

  test(`Ctrl with the wheel, and pinching, leave the size of the page alone: ${language}`, async ({ page }) => {
    await show(page);
    const scrolls = (ctrlKey: boolean) => page.locator('.ProseMirror').evaluate((element, ctrlKey) =>
      element.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, ctrlKey, deltaY: 10 })), ctrlKey);
    expect([await scrolls(false), await scrolls(true)]).toEqual([true, false]);
  });
}
