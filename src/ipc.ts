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

/** A file, as the desktop side names it. The window never works the name out of the path: each system writes paths its own way. */
export interface Place {
  path: string;
  /** What the writer sees of it. */
  name: string;
}

export interface OpenedDocument extends Place {
  text: string;
  hash: string;
  /** The texts of the metadata files it inherits settings from, outermost first. */
  projectMetadata: string[];
}

/** Shows the system's open dialog. Null when the user cancels it. */
export const openDocument = () => invoke<OpenedDocument | null>('document_open');
/** Reads a file that was opened here again, as it is on disk now. */
export const readAgain = (path: string) => invoke<OpenedDocument>('document_open', { path });
/**
 * Refuses unless the file on disk still has `expectedHash`. Null means there must be no file yet.
 * `replace` says that the user agreed to replace a file the system's dialog didn't ask about.
 */
export const saveDocument = (path: string, text: string, expectedHash: string | null, replace?: true) =>
  invoke<{ hash: string; notRecorded?: string | null }>('document_save', { path, text, expectedHash, replace });

export interface SaveTarget extends Place {
  /** Whether `.qmd` was added to the name, so that the dialog asked nothing about a file that has it. */
  renamed: boolean;
  /** The hash of the file already there. */
  hash: string | null;
  /** Whether that is the document's present file. */
  isCurrent: boolean;
}

/** Shows the system's save dialog, starting at the document's present path. Null when the user cancels it. */
export const chooseSaveTarget = (current: string | null) => invoke<SaveTarget | null>('document_save_target', { current });

/** Says that this window can ask about unsaved changes. Returns the document it was opened for, if any. */
export const windowReady = () => invoke<OpenedDocument | null>('window_ready');
/** Opens another, empty window. */
export const openWindow = () => invoke<null>('window_open');
/** Closes this window without asking. */
export const closeWindow = () => invoke<null>('window_close');
/**
 * Answers `quit-requested`. `asking`: this window has a question for the user first, or something to finish, and its
 * answer follows.
 * `ready`: nothing here would be lost. `stay`: the app goes on.
 */
export const answerQuit = (answer: 'asking' | 'ready' | 'stay') => invoke<null>('window_quit', { answer });
/** Shows the system's menu for text at the pointer: Cut, Copy, Paste and Select All. */
export const showTextMenu = () => invoke<null>('window_text_menu');
