import { describe, type Notice } from './environment';
import { checkEnvironment, getSettings, setQuartoPath } from './ipc';
import { compact } from './markup';
import { pathText } from './path-text';

/** The environment report and the Quarto path setting. */
export function mountEnvironment(panel: HTMLElement): void {
  panel.innerHTML = compact(`
    <summary>Environment</summary>
    <div id="report" role="status" aria-live="polite"></div>
    <h2>Quarto executable</h2>
    <form class="path-form">
      <label for="quarto-path">Absolute path. Leave empty to use the first <code dir="ltr">q2</code> on PATH.</label>
      <input id="quarto-path" dir="ltr" autocomplete="off" spellcheck="false" />
      <button type="submit">Save</button>
      <button type="button" id="clear">Clear</button>
    </form>`);

  const report = panel.querySelector<HTMLElement>('#report')!;
  const input = panel.querySelector<HTMLInputElement>('#quarto-path')!;
  const buttons = panel.querySelectorAll('button');

  function show(notices: Notice[]): void {
    report.replaceChildren(
      ...notices.map(({ level, parts }) => {
        const row = document.createElement('div');
        row.className = 'status';
        row.dataset.level = level;
        for (const part of parts) {
          if (typeof part === 'string') row.append(part);
          else row.append(pathText(part.code));
        }
        return row;
      }),
    );
  }

  /** Runs one action at a time, then re-checks, so the report always matches the setting. */
  async function run(action?: () => Promise<unknown>): Promise<void> {
    buttons.forEach((b) => (b.disabled = true));
    const before = input.value;
    report.setAttribute('aria-busy', 'true');
    try {
      await action?.();
      const { quartoPath } = await getSettings();
      // What was typed meanwhile is newer.
      if (input.value === before) input.value = quartoPath ?? '';
      show(describe(await checkEnvironment()));
    } catch (error) {
      show([{ level: 'error', parts: ['Something went wrong: ', { code: String(error) }] }]);
    } finally {
      report.removeAttribute('aria-busy');
      buttons.forEach((b) => (b.disabled = false));
    }
  }

  panel.querySelector('form')!.addEventListener('submit', (event) => {
    event.preventDefault();
    const path = input.value.trim();
    void run(() => setQuartoPath(path === '' ? null : path));
  });
  panel.querySelector('#clear')!.addEventListener('click', () => void run(() => setQuartoPath(null)));

  void run();
}
