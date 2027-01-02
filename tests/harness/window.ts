/** Drives the editor in a browser, with the desktop side mocked. */
import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

interface Call { command: string; args: any }

/** Mocked IPC: each open, save and choice of where to save takes the next answer. A string is a refusal, null a cancelled dialog. An opened file inherits no metadata unless it says so.
 * The desktop side names each file. Here the name comes from a Unix path, and an answer with a Windows path has to bring its own.
 * `first` answers the window's question which document it was opened for. `system` is the one the window believes it runs on. */
export async function start(page: Page, opens: unknown[], saves: unknown[] = [], targets: unknown[] = [], first: unknown = null, system: 'Linux x86_64' | 'Win32' | 'MacIntel' = 'Linux x86_64') {
  await page.addInitScript(({ opens, saves, targets, first, system }) => {
    // Shortcuts differ by system, and the tests run on all of them.
    Object.defineProperty(navigator, 'platform', { value: system });
    const calls: unknown[] = ((window as any).calls = []);
    const answer = (value: any) => {
      if (typeof value === 'string') throw value;
      return value?.path ? { name: value.path.split('/').at(-1), ...value } : value;
    };
    (window as any).__TAURI_INTERNALS__ = {
      invoke: async (command: string, args: unknown) => {
        if (command === 'settings_get') return { quartoPath: null };
        if (command === 'environment_check') throw 'not part of this test';
        const ready = command === 'window_ready';
        if (!ready) calls.push({ command, args });
        if (command.startsWith('window_') && !ready) return null;
        if (command === 'document_save_target') return answer(targets.shift());
        if (command === 'document_save') return answer(saves.shift());
        const opened: any = answer(ready ? first : opens.shift());
        return opened && { projectMetadata: [], ...opened };
      },
    };
  }, { opens, saves, targets, first, system });
  await page.goto('/');
}
export const calls = (page: Page): Promise<Call[]> => page.evaluate(() => (window as any).calls);

/** A key press as the browser reports it under another keyboard layout. */
export const press = (page: Page, code: string, key: string, more: Pick<KeyboardEventInit, 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey' | 'modifierAltGraph' | 'repeat' | 'isComposing'> = {}) =>
  page.evaluate(([code, key, more]) => {
    const event = new KeyboardEvent('keydown', { code, key, ctrlKey: true, bubbles: true, cancelable: true, ...more });
    (document.activeElement ?? document.body).dispatchEvent(event);
    return event.defaultPrevented;
  }, [code, key, more] as const);

export const canvas = (page: Page) => page.getByRole('region', { name: 'Document' });
export const fixture = (name: string) => readFileSync(`fixtures/corpus/${name}.qmd`, 'utf8');

/** What the desktop side does when the user closes the window. */
export const close = (page: Page) => page.evaluate(() => void window.dispatchEvent(new Event('close-requested')));
/** What the desktop side does when the user chooses a command in the system's menu. */
export const menu = (page: Page, command: string) => page.evaluate((detail) => void window.dispatchEvent(new CustomEvent('menu', { detail })), command);
/** What it does when the user quits the app: it asks each window, and again after any of them had a question. */
export const quit = (page: Page, attempt: number) => page.evaluate((detail) => void window.dispatchEvent(new CustomEvent('quit-requested', { detail })), attempt);
export const closed = async (page: Page) => (await calls(page)).some(({ command }) => command === 'window_close');

/** Puts the caret beside `word` in the document, as a click there does. */
export async function caret(page: Page, word: string, side: 'before' | 'after' = 'after') {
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
export const saved = async (page: Page): Promise<string> => {
  await press(page, 'KeyS', 's');
  await expect(page.locator('#message')).toHaveText('Saved');
  return (await calls(page)).filter(({ command }) => command === 'document_save').at(-1)!.args.text;
};

/** Holds back the answers to `command` until `release`, as a system dialog or a slow disk does. */
export async function hold(page: Page, command: string) {
  const gate = await page.evaluateHandle((held) => {
    const internals = (window as any).__TAURI_INTERNALS__;
    const { invoke } = internals;
    const gate = { waiting: 0, open: () => {} };
    const opened = new Promise<void>((done) => { gate.open = done; });
    internals.invoke = async (command: string, args: unknown) => {
      if (command === held) {
        gate.waiting += 1;
        await opened;
      }
      return invoke(command, args);
    };
    return gate;
  }, command);
  return {
    held: () => expect.poll(() => gate.evaluate(({ waiting }) => waiting)).toBe(1),
    release: () => gate.evaluate(({ open }) => open()),
  };
}
/** Leaves `text` underlined at the caret, as an input method does before the user accepts it. */
export async function compose(page: Page, text: string): Promise<void> {
  const client = await page.context().newCDPSession(page);
  await client.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
}
