import type { Page } from '@playwright/test';

/** What a task cost the user, for comparison with rstudio-tasks.json. */
export interface Effort {
  /** Chords count once: modifier keys alone are not keystrokes. */
  keystrokes: number;
  modals: number;
  /** Times focus moved out of the element that had it at the start. */
  focusLeaves: number;
}

/** Records real DOM events in the page while `task` runs. */
export async function measure(page: Page, task: () => Promise<void>): Promise<Effort> {
  await page.evaluate(() => {
    const home = document.activeElement;
    const effort = { keystrokes: 0, modals: 0, focusLeaves: 0 };
    const abort = new AbortController();
    const on = { capture: true, signal: abort.signal };
    addEventListener('keydown', (e) => {
      if (!e.repeat && !['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) effort.keystrokes += 1;
    }, on);
    addEventListener('focusout', (e) => {
      const from = e.target as Node;
      const to = e.relatedTarget as Node | null;
      if (home?.contains(from) && !home.contains(to)) effort.focusLeaves += 1;
    }, on);
    const selector = 'dialog:modal, [aria-modal="true"]';
    let open = document.querySelectorAll(selector).length;
    const observer = new MutationObserver(() => {
      const now = document.querySelectorAll(selector).length;
      effort.modals += Math.max(0, now - open);
      open = now;
    });
    observer.observe(document, { subtree: true, childList: true, attributes: true });
    (window as any).__effort = () => {
      abort.abort();
      observer.disconnect();
      return effort;
    };
  });
  await task();
  return page.evaluate(() => (window as any).__effort());
}

export interface Task {
  id: string;
  target: Effort;
  rstudio: { reconstructed: number; measured: number | null };
}

export interface Comparison {
  id: string;
  effort: Effort;
  withinTarget: boolean;
  rstudio: { keystrokes: number; source: 'measured' | 'reconstructed' };
  keystrokesSaved: number;
}

/** Sets a measured task against RStudio, preferring a measured RStudio count. */
export function compare(task: Task, effort: Effort): Comparison {
  const { measured, reconstructed } = task.rstudio;
  const keystrokes = measured ?? reconstructed;
  return {
    id: task.id,
    effort,
    withinTarget: (Object.keys(task.target) as (keyof Effort)[]).every((k) => effort[k] <= task.target[k]),
    rstudio: { keystrokes, source: measured === null ? 'reconstructed' : 'measured' },
    keystrokesSaved: keystrokes - effort.keystrokes,
  };
}

/** Types with real key events, as a Hebrew or Arabic keyboard layout sends them.
 *  Playwright's own `type` inserts such letters without any key events. */
export async function typeKeys(page: Page, text: string): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  for (const key of text) {
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key, text: key });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key });
  }
  await cdp.detach();
}
