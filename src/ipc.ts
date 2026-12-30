import { invoke } from '@tauri-apps/api/core';

// Mirrors the serde output of src-tauri/core.

export type QuartoStatus =
  | 'ok' | 'notFound' | 'missing' | 'notExecutable' | 'notQuarto' | 'failed' | 'timedOut' | 'tooOld';

export interface Tool {
  status: 'ok' | 'notFound' | 'notWorking' | 'tooOld';
  path: string | null;
  version: string | null;
  minimum: string;
}

export interface Environment {
  quarto: {
    status: QuartoStatus;
    source: 'configured' | 'path' | null;
    path: string | null;
    version: string | null;
    minimum: string;
  };
  pandoc: Tool;
  typst: Tool;
  r: { path: string | null; version: string | null; knitr: string | null; rmarkdown: string | null };
  fonts: { name: string; readable: boolean }[];
  canRender: boolean;
}

export interface Settings {
  quartoPath: string | null;
}

export const checkEnvironment = () => invoke<Environment>('environment_check');
export const getSettings = () => invoke<Settings>('settings_get');
export const setQuartoPath = (path: string | null) =>
  invoke<Settings>('settings_set_quarto_path', { path });

export interface OpenedDocument {
  path: string;
  text: string;
  hash: string;
  /** The texts of the metadata files it inherits settings from, outermost first. */
  projectMetadata: string[];
}

/** Shows the system's open dialog. Null when the user cancels it. */
export const openDocument = () => invoke<OpenedDocument | null>('document_open');
/** Reads a file that was opened here again, as it is on disk now. */
export const readAgain = (path: string) => invoke<OpenedDocument>('document_open', { path });
/** Refuses unless the file on disk still has `expectedHash`. */
export const saveDocument = (path: string, text: string, expectedHash: string) =>
  invoke<{ hash: string }>('document_save', { path, text, expectedHash });
