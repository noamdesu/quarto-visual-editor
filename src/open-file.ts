import type { Editor } from '@tiptap/core';
import { serialize, type QmdDocument } from './editor/document';
import type { Place } from './ipc';

/** The document in the window. */
export interface OpenFile {
  /** Null until a new document is first saved. */
  place: Place | null;
  hash: string | null;
  /** What the file holds now, or what a new document started as. */
  saved: string;
  opened: QmdDocument;
  editor: Editor;
}

/** What a save that wrote the file says. */
export const SAVED = 'Saved';

export const textOf = ({ opened, editor }: OpenFile): string => serialize({ ...opened, root: editor.state.doc });

export const isUnsaved = (file: OpenFile): boolean => textOf(file) !== file.saved;

/** Text still being composed counts too, so it is brought into the document. */
export async function finishComposing({ editor: { view } }: OpenFile): Promise<void> {
  if (!view.composing) return;
  // Leaving the text ends the composition. ProseMirror reads what was composed a moment later.
  view.dom.blur();
  await new Promise((done) => setTimeout(done, 50));
  view.focus();
}
