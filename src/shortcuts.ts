import { isAsking } from './dialog';

/**
 * Runs an action on Ctrl (or Cmd) plus a key. Keys are named by position
 * (`KeyboardEvent.code`), so they work under Hebrew and Arabic layouts too. `Shift+` before one asks for Shift.
 * Nothing runs while a question is open.
 * Keys that edit repeat while held, leave text fields to their own editing, and wait for a composition to end.
 * Nothing runs while a question is open.
 */
export function onShortcut(actions: Record<string, () => void>, { edits = false } = {}): void {
  window.addEventListener('keydown', (event) => {
    const action = actions[(event.shiftKey ? 'Shift+' : '') + event.code];
    // Ctrl+Alt is AltGr on many layouts, which types characters.
    if (!action || event.ctrlKey === event.metaKey || event.altKey) return;
    if (isAsking()) {
      event.preventDefault();
      return;
    }
    if (edits && (event.isComposing || event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    if ((edits || !event.repeat) && !isAsking()) action();
  });
}
