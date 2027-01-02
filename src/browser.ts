/** Keeps what a web engine would do by itself away from the writer. Reloading and leaving the page are refused by the desktop side. */
import { showTextMenu } from './ipc';
import { isMac } from './system';

const isText = (target: EventTarget | null): boolean => target instanceof HTMLElement && (target.isContentEditable || target instanceof HTMLInputElement);

export function keepBrowserOut(): void {
  // On macOS the menu of text is the system's own, with its spelling suggestions, and nothing of a browser in it.
  window.addEventListener('contextmenu', (event) => {
    if (isMac && isText(event.target)) return;
    event.preventDefault();
    if (isText(event.target)) void showTextMenu();
  });
  // Dropping a file or a link would open it in place of the editor.
  for (const type of ['dragover', 'drop'] as const) {
    window.addEventListener(type, (event) => {
      if (!isText(event.target) || event.dataTransfer?.types.includes('Files')) event.preventDefault();
    }, { capture: true });
  }
  // This is also how engines report pinching.
  window.addEventListener('wheel', (event) => {
    if (event.ctrlKey) event.preventDefault();
  }, { passive: false });
}
