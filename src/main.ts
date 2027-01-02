import './styles/tokens.css';
import './styles/fonts.css';
import './styles/app.css';
import { keepBrowserOut } from './browser';
import { isAsking } from './dialog';
import { mountEnvironment } from './environment-panel';
import { openWindow } from './ipc';
import { compact } from './markup';
import { describeShortcut, onShortcut, shortcutName, shortcutText } from './shortcuts';
import { isMac } from './system';
import { mountWorkspace } from './workspace';

const app = document.querySelector<HTMLElement>('#app')!;
app.innerHTML = compact(`
  <header role="toolbar" aria-label="Document actions">
    <button type="button" id="new">New</button>
    <button type="button" id="open">Open</button>
    <button type="button" id="save" disabled>Save</button>
    <button type="button" id="save-as" disabled>Save As…</button>
    <button type="button" id="language" disabled>Language</button>
    <button type="button" id="new-window">New window</button>
    <select id="style" aria-label="Style" disabled>
      <option value="0">Normal text</option>
      ${[1, 2, 3, 4, 5, 6].map((level) => `<option value="${level}">Heading ${level}</option>`).join('')}
    </select>
    <div id="direction" role="group" aria-label="Text direction">
      <button type="button" data-direction="auto" aria-pressed="false" disabled>Auto</button>
      <button type="button" data-direction="rtl" aria-pressed="false" disabled>Right-to-left</button>
      <button type="button" data-direction="ltr" aria-pressed="false" disabled>Left-to-right</button>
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
  style: find<HTMLSelectElement>('style'),
  directions: [...find('direction').querySelectorAll('button')],
  warnings: find('warnings'),
  onOpened: () => (environment.open = false),
});
const BUTTONS: Record<string, { button: HTMLElement; action: () => void; key?: string }> = {
  new: { button: find('new'), action: workspace.create, key: 'KeyN' },
  open: { button: find('open'), action: workspace.open, key: 'KeyO' },
  save: { button: find('save'), action: workspace.save, key: 'KeyS' },
  'save-as': { button: find('save-as'), action: workspace.saveAs, key: 'Shift+KeyS' },
  'new-window': { button: find('new-window'), action: () => void openWindow().catch((error) => { find('error').textContent = String(error); }), key: 'Shift+KeyN' },
  language: { button: find('language'), action: workspace.setLanguage },
};
for (const { button, action, key } of Object.values(BUTTONS)) {
  button.addEventListener('click', action);
  if (!key) continue;
  describeShortcut(button, key);
  onShortcut({ [key]: action });
}
const direction = (name: string) => find('direction').querySelector<HTMLElement>(`[data-direction=${name}]`)!;
describeShortcut(direction('rtl'), 'Shift+KeyD');
describeShortcut(direction('ltr'), 'Shift+KeyA');
const LEVEL_KEYS: Record<string, number> = { 'Alt+Digit1': 1, 'Alt+Digit2': 2, 'Alt+Digit0': 0 };
const style = find<HTMLSelectElement>('style');
style.title = Object.entries(LEVEL_KEYS).map(([key, level]) => `${style.options[level]!.text}: ${shortcutText(key)}`).join('\n');
style.setAttribute('aria-keyshortcuts', Object.keys(LEVEL_KEYS).map(shortcutName).join(' '));
onShortcut({
  ...Object.fromEntries(Object.entries(LEVEL_KEYS).map(([key, level]) => [key, () => workspace.style(level)])),
  KeyZ: workspace.undo, 'Shift+KeyZ': workspace.redo, ...(isMac ? {} : { KeyY: workspace.redo }),
  'Shift+KeyD': () => workspace.direct('rtl'), 'Shift+KeyA': () => workspace.direct('ltr'),
}, { edits: true });

/** A text field has an undo of its own. */
const travel = (command: 'undo' | 'redo') => {
  if (document.activeElement instanceof HTMLInputElement) document.execCommand(command);
  else workspace[command]();
};
// The desktop side sends this when the user chooses a command in the system's menu.
window.addEventListener('menu', (event) => {
  const command = (event as CustomEvent<string>).detail;
  if (isAsking()) return;
  const level = command === 'normal-text' ? '0' : /^heading-([1-6])$/.exec(command)?.[1];
  if (command === 'undo' || command === 'redo') travel(command);
  else if (level) workspace.style(Number(level));
  else (BUTTONS[command]?.button ?? direction(command)).click();
});
// The desktop side sends this when the user closes the window, and leaves the closing to it.
window.addEventListener('close-requested', workspace.close);
// And this to each window in turn when the user quits the app.
window.addEventListener('quit-requested', (event) => workspace.quit((event as CustomEvent<number>).detail));
keepBrowserOut();
workspace.start();
