import { describe as group, expect, test } from 'vitest';
import { describe, type Notice } from '../../src/environment';
import type { Environment, QuartoStatus } from '../../src/ipc';

const good: Environment = {
  quarto: { status: 'ok', source: 'configured', path: '/כלים/quarto', version: '2.0.56', minimum: '2.0.56-nightly.20261229' },
  pandoc: { status: 'ok', path: '/כלים/pandoc', version: '3.15', minimum: '3.13' },
  typst: { status: 'ok', path: '/أدوات/typst', version: '0.15.1', minimum: '0.15.1' },
  r: { path: '/usr/bin/Rscript', version: '4.6.1', knitr: '1.51', rmarkdown: '2.32' },
  fonts: [{ name: 'Noto Serif Hebrew', readable: true }, { name: 'Noto Naskh Arabic', readable: true }],
  canRender: true,
};
const text = (n: Notice) => n.parts.map((p) => (typeof p === 'string' ? p : p.code)).join('');
const quarto = (status: QuartoStatus, extra: Partial<Environment['quarto']> = {}) =>
  describe({ ...good, canRender: false, quarto: { ...good.quarto, status, ...extra } })[0]!;

group('environment messages', () => {
  test('all good', () => {
    expect(describe(good).every((n) => n.level === 'ok')).toBe(true);
  });

  test.each(['/כלים/quarto', '/أدوات/quarto'])('a bad configured path %s is named, isolated, and can be fixed', (path) => {
    for (const status of ['missing', 'notExecutable', 'notQuarto', 'failed', 'timedOut', 'tooOld'] as const) {
      const notice = quarto(status, { path });
      expect(notice.level).toBe('error');
      expect(notice.parts).toContainEqual({ code: path });
      expect(text(notice)).toContain('Correct the path below, or clear it');
    }
  });

  test('too old and unparseable versions show what was found and what is needed', () => {
    expect(text(quarto('tooOld', { version: '1.11.10' }))).toMatch(/1\.11\.10.*2\.0\.56-nightly\.20261229 or later/);
    expect(text(quarto('notQuarto', { version: 'banana' }))).toMatch(/banana.*2\.0\.56-nightly\.20261229 or later/);
  });

  test('a Quarto that fails is not told its version is wrong', () => {
    const shown = text(quarto('failed', { version: '2.0.56' }));
    expect(shown).toContain('exited with an error');
    expect(shown).not.toContain('not a Quarto version');
  });

  test('Quarto not found says how to fix it and that editing still works', () => {
    const shown = text(quarto('notFound', { path: null, source: null }));
    expect(shown).toMatch(/Quarto not found.*Distrobox.*PATH.*path below.*still edit and save/);
  });

  test.each(['pandoc', 'typst'] as const)('a missing, old or broken %s is an error that says how to fix it', (tool) => {
    const show = (extra: object) => describe({ ...good, canRender: false, [tool]: { ...good[tool], ...extra } }).find((n) => n.level === 'error')!;
    const name = tool === 'pandoc' ? 'Pandoc' : 'Typst';
    expect(text(show({ status: 'notFound', path: null, version: null }))).toMatch(new RegExp(`${name}.*not found.*Distrobox.*PATH.*QUARTO_${name.toUpperCase()}`));
    expect(text(show({ status: 'tooOld', version: '0.1' }))).toMatch(new RegExp(`0\\.1.*${good[tool].minimum} or later`));
    expect(show({ status: 'notWorking', version: null }).parts).toContainEqual({ code: good[tool].path });
  });

  test('a missing font is a warning that names the font', () => {
    const env = { ...good, fonts: [{ name: 'Noto Serif Hebrew', readable: false }, { name: 'Noto Naskh Arabic', readable: true }] };
    const last = describe(env).at(-1)!;
    expect(last.level).toBe('warning');
    expect(text(last)).toContain('Noto Serif Hebrew');
  });

  test('missing R or packages is a warning', () => {
    const r = (r: Partial<Environment['r']>) => describe({ ...good, r: { ...good.r, ...r } })[3]!;
    expect(text(r({ path: null }))).toContain('R was not found');
    expect(text(r({ knitr: null, rmarkdown: null }))).toContain('knitr, rmarkdown');
    expect(r({ knitr: null }).level).toBe('warning');
  });
});
