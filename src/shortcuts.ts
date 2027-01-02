import { isAsking } from './dialog';
import { isMac } from './system';

/**
 * Runs an action on Ctrl, or on macOS Command, plus a key. Keys are named by position
 * (`KeyboardEvent.code`), so they work under Hebrew and Arabic layouts too. `Shift+` before one asks for Shift, and `Alt+` for Alt.
 * Keys that edit repeat while held, leave text fields to their own editing, and wait for a composition to end.
 * Nothing runs while a question is open.
 *
 * The system's menu has the same shortcuts. Where the menu takes a key, the page never sees it. Where the page
 * comes first, or the menu doesn't know the layout's letter, it runs here.
 */
export function onShortcut(actions: Record<string, () => void>, { edits = false } = {}): void {
  window.addEventListener('keydown', (event) => {
    const action = actions[(event.altKey ? 'Alt+' : '') + (event.shiftKey ? 'Shift+' : '') + event.code];
    // On Windows AltGr comes with Ctrl and Alt, and types characters.
    const types = !isMac && event.getModifierState('AltGraph');
    if (!action || types || event.metaKey !== isMac || event.ctrlKey === isMac) return;
    if (isAsking()) {
      event.preventDefault();
      return;
    }
    if (edits && (event.isComposing || event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    if (edits || !event.repeat) action();
  });
}

const partsOf = (key: string) => ({ character: key.at(-1)!, alt: key.includes('Alt+'), shift: key.includes('Shift+') });
export function shortcutText(key: string): string {
  const { character, alt, shift } = partsOf(key);
  return isMac ? `${alt ? '⌥' : ''}${shift ? '⇧' : ''}⌘${character}` : `Ctrl+${alt ? 'Alt+' : ''}${shift ? 'Shift+' : ''}${character}`;
}
/** The same as `aria-keyshortcuts` has it. */
export function shortcutName(key: string): string {
  const { character, alt, shift } = partsOf(key);
  return `${isMac ? 'Meta' : 'Control'}+${alt ? 'Alt+' : ''}${shift ? 'Shift+' : ''}${character}`;
}

/** Tells what a button's shortcut is, in the way of this system. `key` is as in `onShortcut`. */
export function describeShortcut(button: HTMLElement, key: string): void {
  button.title = shortcutText(key);
  button.setAttribute('aria-keyshortcuts', shortcutName(key));
}
