import './styles/tokens.css';
import './styles/fonts.css';
import './styles/app.css';
import { describe, type Notice } from './environment';
import { checkEnvironment, getSettings, setQuartoPath } from './ipc';

const app = document.querySelector<HTMLElement>('#app')!;
app.innerHTML = `
  <h1>Environment</h1>
  <div id="report" role="status" aria-live="polite"></div>
  <h2>Quarto executable</h2>
  <form class="path-form">
    <label for="quarto-path">Absolute path. Leave empty to use the first <code dir="ltr">q2</code> on PATH.</label>
    <input id="quarto-path" dir="ltr" autocomplete="off" spellcheck="false" />
    <button type="submit">Save</button>
    <button type="button" id="clear">Clear</button>
  </form>`;

const report = app.querySelector<HTMLElement>('#report')!;
const input = app.querySelector<HTMLInputElement>('#quarto-path')!;
const buttons = app.querySelectorAll('button');

/** A path reads left to right, whatever the script of its folder names. */
function code(text: string): HTMLElement {
  const isolate = (content: string) => {
    const bdi = document.createElement('bdi');
    bdi.textContent = content;
    return bdi;
  };
  const whole = isolate('');
  whole.className = 'code';
  whole.dir = 'ltr';
  whole.append(...text.split('/').flatMap((name, i) => (i === 0 ? [isolate(name)] : ['/', isolate(name)])));
  return whole;
}

function show(notices: Notice[]): void {
  report.replaceChildren(
    ...notices.map(({ level, parts }) => {
      const row = document.createElement('div');
      row.className = 'status';
      row.dataset.level = level;
      for (const part of parts) {
        if (typeof part === 'string') row.append(part);
        else row.append(code(part.code));
      }
      return row;
    }),
  );
}

/** Runs one action at a time, then re-checks, so the report always matches the setting. */
async function run(action?: () => Promise<unknown>): Promise<void> {
  buttons.forEach((b) => (b.disabled = true));
  report.setAttribute('aria-busy', 'true');
  try {
    await action?.();
    input.value = (await getSettings()).quartoPath ?? '';
    show(describe(await checkEnvironment()));
  } catch (error) {
    show([{ level: 'error', parts: ['Something went wrong: ', { code: String(error) }] }]);
  } finally {
    report.removeAttribute('aria-busy');
    buttons.forEach((b) => (b.disabled = false));
  }
}

app.querySelector('form')!.addEventListener('submit', (event) => {
  event.preventDefault();
  const path = input.value.trim();
  void run(() => setQuartoPath(path === '' ? null : path));
});
app.querySelector('#clear')!.addEventListener('click', () => void run(() => setQuartoPath(null)));

void run();
