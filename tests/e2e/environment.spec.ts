import { expect, test, type Page } from '@playwright/test';
import { hold } from '../harness/window';

// Mocked IPC: a tiny stand-in for the Rust side, installed before the app loads.
async function start(page: Page, configured: string | null = null) {
  await page.addInitScript((initial) => {
    let quartoPath = initial;
    const report = () => ({
      quarto: quartoPath
        ? { status: 'missing', source: 'configured', path: quartoPath, version: null, minimum: '2.0.56' }
        : { status: 'ok', source: 'path', path: '/usr/bin/q2', version: '2.0.56', minimum: '2.0.56' },
      pandoc: { status: 'ok', path: '/usr/bin/pandoc', version: '3.15', minimum: '3.13' },
      typst: { status: 'ok', path: '/usr/bin/typst', version: '0.15.1', minimum: '0.15.1' },
      r: { path: '/usr/bin/Rscript', version: '4.6.1', knitr: '1.51', rmarkdown: '2.32' },
      fonts: [{ name: 'Noto Serif Hebrew', readable: false }],
      canRender: !quartoPath,
    });
    (window as any).__TAURI_INTERNALS__ = {
      invoke: async (command: string, args: any) => {
        if (command === 'settings_set_quarto_path') quartoPath = args.path;
        return command === 'environment_check' ? report() : { quartoPath };
      },
    };
  }, configured);
  await page.goto('/');
}

for (const path of ['/בית/כלי עבודה/quarto', '/بيت/أدوات/quarto']) {
  test(`a bad path is isolated, then cleared: ${path}`, async ({ page }) => {
    await start(page);
    const report = page.locator('#report');
    const panel = page.getByRole('group');
    await expect(report).toContainText('Quarto 2.0.56');
    await page.getByRole('textbox').fill(path);
    await panel.getByRole('button', { name: 'Save' }).click();
    const shown = report.locator('[data-level=error] .code');
    await expect(shown).toHaveText(path);
    await expect(shown).toHaveCSS('unicode-bidi', 'isolate');
    // Folder names keep path order on screen: each starts to the right of the one before.
    const lefts = await shown.locator('bdi').evaluateAll((names) => names.map((n) => n.getBoundingClientRect().x));
    expect(lefts).toEqual([...lefts].sort((a, b) => a - b));
    await page.getByRole('button', { name: 'Clear' }).click();
    await expect(report.locator('[data-level=error]')).toHaveCount(0);
    await expect(page.getByRole('textbox')).toHaveValue('');
  });

  test(`a path typed while the one before is being saved stays: ${path}`, async ({ page }) => {
    await start(page);
    const input = page.getByRole('textbox');
    await expect(page.locator('#report')).toContainText('Quarto 2.0.56');
    await input.fill('/old');
    const { held, release } = await hold(page, 'settings_set_quarto_path');
    await input.press('Enter');
    await held();
    await input.fill(path);
    await release();
    await expect(page.locator('#report [data-level=error]')).toContainText('/old');
    await expect(input).toHaveValue(path);
  });
}

test('a missing font is named and nothing else is blocked', async ({ page }) => {
  await start(page);
  await expect(page.locator('[data-level=warning]')).toContainText('Noto Serif Hebrew');
  await expect(page.getByRole('group').getByRole('button', { name: 'Save' })).toBeEnabled();
});
