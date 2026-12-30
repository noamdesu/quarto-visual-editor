import './styles/tokens.css';
import './styles/fonts.css';
import './styles/app.css';
import { mountEnvironment } from './environment-panel';
import { onShortcut } from './shortcuts';
import { mountWorkspace } from './workspace';

const app = document.querySelector<HTMLElement>('#app')!;
app.innerHTML = `
  <header role="toolbar" aria-label="Document actions">
    <button type="button" id="new" aria-keyshortcuts="Control+N" title="Ctrl+N">New</button>
    <button type="button" id="open" aria-keyshortcuts="Control+O" title="Ctrl+O">Open</button>
    <button type="button" id="save" aria-keyshortcuts="Control+S" title="Ctrl+S" disabled>Save</button>
    <button type="button" id="save-as" aria-keyshortcuts="Control+Shift+S" title="Ctrl+Shift+S" disabled>Save As…</button>
    <button type="button" id="language" disabled>Language</button>
    <span id="document-name"></span>
    <span id="unsaved" role="img" aria-label="Unsaved changes" title="Unsaved changes" hidden>●</span>
  </header>
  <main>
    <div id="error" role="alert"></div>
    <details id="environment" open></details>
    <section id="canvas" aria-label="Document" hidden></section>
  </main>
  <section id="warnings" aria-label="Warnings" hidden><ul></ul></section>
  <footer id="message" role="status"></footer>`;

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
  warnings: find('warnings'),
  onOpened: () => (environment.open = false),
});
find('new').addEventListener('click', workspace.create);
find('open').addEventListener('click', workspace.open);
find('save').addEventListener('click', workspace.save);
find('save-as').addEventListener('click', workspace.saveAs);
find('language').addEventListener('click', workspace.setLanguage);
onShortcut({ KeyN: workspace.create, KeyO: workspace.open, KeyS: workspace.save, 'Shift+KeyS': workspace.saveAs });
onShortcut({ KeyZ: workspace.undo, 'Shift+KeyZ': workspace.redo, KeyY: workspace.redo }, { edits: true });
