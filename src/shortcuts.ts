/**
 * Runs an action on Ctrl (or Cmd) plus a key. Keys are named by position
 * (`KeyboardEvent.code`), so they work under Hebrew and Arabic layouts too.
 */
export function onShortcut(actions: Record<string, () => void>): void {
  window.addEventListener('keydown', (event) => {
    const action = actions[event.code];
    // Ctrl+Alt is AltGr on many layouts, which types characters.
    if (!action || event.ctrlKey === event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (!event.repeat) action();
  });
}
