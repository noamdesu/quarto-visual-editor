import './styles/tokens.css';
import './styles/fonts.css';
import './styles/app.css';
import { mountEnvironment } from './environment-panel';
import { openWindow } from './ipc';
import { compact } from './markup';
import { onShortcut } from './shortcuts';
import { mountWorkspace } from './workspace';

const app = document.querySelector<HTMLElement>('#app')!;
app.innerHTML = compact(`
  <header role="toolbar" aria-label="Document actions">
    <button type="button" id="new" aria-keyshortcuts="Control+N" title="Ctrl+N">New</button>
    <button type="button" id="open" aria-keyshortcuts="Control+O" title="Ctrl+O">Open</button>
    <button type="button" id="save" aria-keyshortcuts="Control+S" title="Ctrl+S" disabled>Save</button>
    <button type="button" id="save-as" aria-keyshortcuts="Control+Shift+S" title="Ctrl+Shift+S" disabled>Save As…</button>
    <button type="button" id="language" disabled>Language</button>
    <button type="button" id="new-window" aria-keyshortcuts="Control+Shift+N" title="Ctrl+Shift+N">New window</button>
    <div id="direction" role="group" aria-label="Text direction">
      <button type="button" data-direction="auto" aria-pressed="false" disabled>Auto</button>
      <button type="button" data-direction="rtl" aria-pressed="false" aria-keyshortcuts="Control+Shift+D" title="Ctrl+Shift+D" disabled>Right-to-left</button>
      <button type="button" data-direction="ltr" aria-pressed="false" aria-keyshortcuts="Control+Shift+A" title="Ctrl+Shift+A" disabled>Left-to-right</button>
    </div>
    <span id="document-name"></span>
    <span id="unsaved" role="img" aria-label="Unsaved changes" title="Unsaved changes" hidden>●</span>
  </header>
  <main>
    <div id="error" role="alert"></div>
    <details id="environment" open></details>
    <section id="canvas" aria-label="Document" hidden></section>
  </main>
  <section id="warnings" aria-label="Warnings" hidden><ul></ul></section>
  <footer id="message" role="status"></footer>`);

const find = <T extends HTMLElement>(id: string) => app.querySelector<T>(`#${id}`)!;
const environment = find<HTMLDetailsElement>('environment');
mountEnvironment(environment);

const workspace = mountWorkspace({
  canvas: find('canvas'),
  name: find('document-name'),
  message: find('message'),
  error: find('error'),
  save: find<HTMLButtonElement>('save'),
  saveAs: find<HTMLButtonElement>('save-as'),
  language: find<HTMLButtonElement>('language'),
  unsaved: find('unsaved'),
  directions: [...find('direction').querySelectorAll('button')],
  warnings: find('warnings'),
  onOpened: () => (environment.open = false),
});
find('new').addEventListener('click', workspace.create);
find('open').addEventListener('click', workspace.open);
find('save').addEventListener('click', workspace.save);
const newWindow = () => void openWindow().catch((error) => { find('error').textContent = String(error); });
find('new-window').addEventListener('click', newWindow);
find('save-as').addEventListener('click', workspace.saveAs);
find('language').addEventListener('click', workspace.setLanguage);
onShortcut({ KeyN: workspace.create, KeyO: workspace.open, KeyS: workspace.save, 'Shift+KeyN': newWindow, 'Shift+KeyS': workspace.saveAs });
onShortcut({ KeyZ: workspace.undo, 'Shift+KeyZ': workspace.redo, KeyY: workspace.redo, 'Shift+KeyD': () => workspace.direct('rtl'), 'Shift+KeyA': () => workspace.direct('ltr') }, { edits: true });
// Undo in a text field is up to the web engine, but on macOS to the app's menu, which has none yet.
window.addEventListener('keydown', (event) => {
  if (!event.metaKey || event.code !== 'KeyZ' || !(event.target instanceof HTMLInputElement)) return;
  event.preventDefault();
  document.execCommand(event.shiftKey ? 'redo' : 'undo');
});
// The desktop side sends this when the user closes the window, and leaves the closing to it.
window.addEventListener('close-requested', workspace.close);
// Elsewhere the webview's own menu offers Reload, which would lose unsaved changes without asking.
window.addEventListener('contextmenu', (event) => {
  const { target } = event;
  if (!(target instanceof HTMLElement && (target.isContentEditable || target instanceof HTMLInputElement))) event.preventDefault();
});
workspace.start();
