/**
 * The external programs the checks run. Their places come from the environment or from an untracked
 * `.env.local` at the root, which the environment overrides. README.md lists the variables.
 */
import { accessSync, constants, existsSync, statSync } from 'node:fs';
import { delimiter, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const local = fileURLToPath(new URL('../.env.local', import.meta.url));
if (existsSync(local)) process.loadEnvFile(local);

/** The environment to run them in, with Quarto 2's Pandoc and Typst first on PATH. Windows may spell that name `Path`. */
export const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => name.toUpperCase() !== 'PATH')),
  PATH: [process.env.QVE_QUARTO_TOOLS, process.env.PATH].filter(Boolean).join(delimiter),
};

const PROGRAMS = {
  quarto: { command: process.env.QVE_QUARTO || 'q2', set: 'QVE_QUARTO to Quarto 2' },
  pandoc: { command: 'pandoc', set: 'QVE_QUARTO_TOOLS to the folders holding Pandoc and Typst' },
  typst: { command: 'typst', set: 'QVE_QUARTO_TOOLS to the folders holding Pandoc and Typst' },
  // Known by this one: Git for Windows has a `pdftotext` of its own, and puts it first on PATH in a hook.
  poppler: { command: 'pdffonts' },
  tauriDriver: { command: process.env.TAURI_DRIVER || 'tauri-driver', set: 'TAURI_DRIVER to tauri-driver' },
  edgeDriver: { command: process.env.EDGE_DRIVER || 'msedgedriver', set: 'EDGE_DRIVER to msedgedriver' },
};

function isProgram(path) {
  try {
    accessSync(path, constants.X_OK);
    return statSync(path).isFile();
  } catch {
    return false;
  }
}
/** The full path of a program, given by its name on PATH or by a path. On Windows `.exe` may be left out. */
function find(command) {
  const places = command.includes('/') || command.includes(sep) ? [resolve(command)] : env.PATH.split(delimiter).map((folder) => join(folder, command));
  return places.flatMap((place) => (process.platform === 'win32' && !/\.exe$/i.test(place) ? [`${place}.exe`] : [place])).find(isProgram);
}

/** The full path of each program named. Throws, saying what to set, when one is missing. */
export function programs(...names) {
  const found = Object.fromEntries(names.map((name) => [name, find(PROGRAMS[name].command)]));
  const missing = names.filter((name) => !found[name]);
  if (missing.length) {
    throw new Error(`Missing: ${missing.map((name) => `${PROGRAMS[name].command}${PROGRAMS[name].set ? ` (set ${PROGRAMS[name].set})` : ', from Poppler'}`).join('; ')}. `
      + 'Put it on PATH, or set it in .env.local. See "Set up" in README.md.');
  }
  return found;
}
