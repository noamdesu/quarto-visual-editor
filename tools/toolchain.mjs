/**
 * The external programs the checks run. Their places come from the environment or from an untracked
 * `.env.local` at the root, which the environment overrides. README.md lists the variables.
 */
import { accessSync, constants, existsSync, statSync } from 'node:fs';
import { delimiter, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const local = fileURLToPath(new URL('../.env.local', import.meta.url));
if (existsSync(local)) process.loadEnvFile(local);

/** The environment to run them in, with Quarto 2's Pandoc and Typst first on PATH. */
export const env = {
  ...process.env,
  PATH: [process.env.QVE_QUARTO_TOOLS, process.env.PATH].filter(Boolean).join(delimiter),
};

const PROGRAMS = {
  quarto: { command: process.env.QVE_QUARTO || 'q2', set: 'QVE_QUARTO to Quarto 2' },
  pandoc: { command: 'pandoc', set: 'QVE_QUARTO_TOOLS to the folders holding Pandoc and Typst' },
  typst: { command: 'typst', set: 'QVE_QUARTO_TOOLS to the folders holding Pandoc and Typst' },
  tauriDriver: { command: process.env.TAURI_DRIVER || 'tauri-driver', set: 'TAURI_DRIVER to tauri-driver' },
};

function isProgram(path) {
  try {
    accessSync(path, constants.X_OK);
    return statSync(path).isFile();
  } catch {
    return false;
  }
}
const isFound = (command) =>
  (command.includes('/') ? [resolve(command)] : env.PATH.split(delimiter).map((folder) => join(folder, command))).some(isProgram);

/** The command for each program named. Throws, saying what to set, when one is missing. */
export function programs(...names) {
  const missing = names.filter((name) => !isFound(PROGRAMS[name].command));
  if (missing.length) {
    throw new Error(`Missing: ${missing.map((name) => `${PROGRAMS[name].command} (set ${PROGRAMS[name].set})`).join('; ')}. `
      + 'Put it on PATH, or set it in .env.local. See "Set up" in README.md.');
  }
  return Object.fromEntries(names.map((name) => [name, PROGRAMS[name].command]));
}
