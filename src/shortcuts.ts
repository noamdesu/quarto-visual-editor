import { isAsking } from './dialog';
import { isMac } from './system';

/**
 * Runs an action on Ctrl, or on macOS Command, plus a key. Keys are named by position
 * (`KeyboardEvent.code`), so they work under Hebrew and Arabic layouts too. `Shift+` before one asks for Shift.
 * Keys that edit repeat while held, leave text fields to their own editing, and wait for a composition to end.
 * Nothing runs while a question is open.
 *
 * The system's menu has the same shortcuts. Where the menu takes a key, the page never sees it. Where the page
 * comes first, or the menu doesn't know the layout's letter, it runs here.
 */
export function onShortcut(actions: Record<string, () => void>, { edits = false } = {}): void {
  window.addEventListener('keydown', (event) => {
    const action = actions[(event.shiftKey ? 'Shift+' : '') + event.code];
    // Ctrl+Alt is AltGr on many layouts, which types characters.
    if (!action || event.altKey || event.metaKey !== isMac || event.ctrlKey === isMac) return;
    if (isAsking()) {
      event.preventDefault();
      return;
    }
    if (edits && (event.isComposing || event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    if (edits || !event.repeat) action();
  });
}

/** Tells what a button's shortcut is, in the way of this system. `key` is as in `onShortcut`. */
export function describeShortcut(button: HTMLElement, key: string): void {
  const [letter, shift] = [key.at(-1)!, key.startsWith('Shift+')];
  button.title = isMac ? `${shift ? '⇧' : ''}⌘${letter}` : `Ctrl+${shift ? 'Shift+' : ''}${letter}`;
  button.setAttribute('aria-keyshortcuts', `${isMac ? 'Meta' : 'Control'}+${shift ? 'Shift+' : ''}${letter}`);
}
