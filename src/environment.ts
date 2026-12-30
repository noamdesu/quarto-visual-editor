import type { Environment, Tool } from './ipc';

export type Level = 'ok' | 'warning' | 'error';
/** `code` parts are paths, names or versions: shown isolated so RTL names stay readable. */
export type Part = string | { code: string };
export interface Notice { level: Level; parts: Part[] }

/** Turns a check report into what the user reads. */
export function describe(env: Environment): Notice[] {
  return [quarto(env), tool('Pandoc', env.pandoc), tool('Typst', env.typst), r(env), ...fonts(env)];
}

function quarto({ quarto: q }: Environment): Notice {
  const path = { code: q.path ?? '' };
  const fix = q.source === 'configured' ? ' Correct the path below, or clear it to use PATH.' : '';
  const error = (...parts: Part[]): Notice => ({ level: 'error', parts: [...parts, fix] });
  switch (q.status) {
    case 'ok':
      return { level: 'ok', parts: ['Quarto ', { code: q.version ?? '' }, ' at ', path] };
    case 'notFound':
      return error('Quarto not found. Install Quarto 2 inside the Distrobox container and add ', { code: 'q2' }, ' to PATH, or set its path below. You can still edit and save.');
    case 'missing':
      return error('There is no file at the configured Quarto path ', path, '.');
    case 'notExecutable':
      return error('The configured Quarto path ', path, ' is not executable.');
    case 'notQuarto':
      return q.version === null
        ? error(path, ' did not behave like Quarto.')
        : error(path, ' reported the version ', { code: q.version }, ', which is not a Quarto version. Quarto ', { code: q.minimum }, ' or later is required.');
    case 'failed':
      return error(path, ' exited with an error when asked for its version.');
    case 'timedOut':
      return error(path, ' did not report a version within 5 seconds.');
    case 'tooOld':
      return error('Quarto ', { code: q.version ?? '' }, ' at ', path, ' is too old. Rendering is off until you select ', { code: q.minimum }, ' or later.');
  }
}

/** Quarto 2 doesn't ship Pandoc or Typst; they are installed beside it. */
function tool(name: 'Pandoc' | 'Typst', t: Tool): Notice {
  const path = { code: t.path ?? '' };
  const fix: Part[] = [' Install ', { code: t.minimum }, ' or later inside the Distrobox container and add it to PATH, or set ', { code: `QUARTO_${name.toUpperCase()}` }, '. PDFs cannot be rendered until then.'];
  switch (t.status) {
    case 'ok':
      return { level: 'ok', parts: [`${name} `, { code: t.version ?? '' }, ' at ', path] };
    case 'notFound':
      return { level: 'error', parts: [`${name}, which Quarto 2 needs, was not found.`, ...fix] };
    case 'notWorking':
      return { level: 'error', parts: [`${name} at `, path, ' did not report a version.', ...fix] };
    case 'tooOld':
      return { level: 'error', parts: [`${name} `, { code: t.version ?? '' }, ' at ', path, ' is too old.', ...fix] };
  }
}

function r({ r: env }: Environment): Notice {
  if (!env.path) return { level: 'warning', parts: ['R was not found. R chunks cannot run.'] };
  if (!env.version) return { level: 'warning', parts: ['R at ', { code: env.path }, ' did not respond. R chunks cannot run.'] };
  const missing = [env.knitr ? '' : 'knitr', env.rmarkdown ? '' : 'rmarkdown'].filter(Boolean);
  if (missing.length > 0) {
    return { level: 'warning', parts: ['R ', { code: env.version }, ' is missing ', { code: missing.join(', ') }, '. R chunks cannot run.'] };
  }
  return { level: 'ok', parts: ['R ', { code: env.version }, ' with knitr ', { code: env.knitr! }, ' and rmarkdown ', { code: env.rmarkdown! }] };
}

function fonts({ fonts: all }: Environment): Notice[] {
  const broken = all.filter((f) => !f.readable);
  if (broken.length === 0) return [{ level: 'ok', parts: ['Bundled Latin, Hebrew and Arabic fonts are present'] }];
  return broken.map((f) => ({
    level: 'warning',
    parts: ['The bundled font ', { code: f.name }, ' is missing or unreadable. Text in its script may look wrong in PDFs; other text is unaffected.'],
  }));
}
