import { Editor } from '@tiptap/core';
import { extensions, parse, serialize, type QmdDocument } from './editor/document';
import { editing } from './editor/editing';
import { openDocument, saveDocument } from './ipc';
import { pathText } from './path-text';

interface Surfaces {
  canvas: HTMLElement;
  name: HTMLElement;
  /** What just happened, announced politely. */
  message: HTMLElement;
  /** What went wrong, announced at once. */
  error: HTMLElement;
  save: HTMLButtonElement;
  /** Shown while the document differs from the saved file. */
  unsaved: HTMLElement;
  onOpened: () => void;
}

interface OpenFile {
  path: string;
  hash: string;
  /** What the file holds now. */
  saved: string;
  opened: QmdDocument;
  editor: Editor;
}

/** Messages about a file start with its path, which must not turn the sentence around. */
function explain(message: string): (string | HTMLElement)[] {
  const [, path, rest] = /^(\/.*?\.qmd)(: .*)$/is.exec(message) ?? [];
  return path && rest ? [pathText(path), rest] : [message];
}

/** The one open document, and opening and saving it. */
export function mountWorkspace(ui: Surfaces): { open: () => void; save: () => void } {
  let file: OpenFile | undefined;
  let busy = false;

  /** One action at a time, so a save can't overlap an open or another save. */
  async function run(action: () => Promise<string>): Promise<void> {
    if (busy) return;
    busy = true;
    ui.message.textContent = '';
    ui.error.textContent = '';
    try {
      ui.message.textContent = await action();
    } catch (error) {
      ui.error.append(...explain(String(error)));
    } finally {
      busy = false;
    }
  }

  const text = ({ opened, editor }: OpenFile) => serialize({ ...opened, root: editor.state.doc });

  const isUnsaved = () => file !== undefined && text(file) !== file.saved;

  function showUnsaved(): void {
    const unsaved = isUnsaved();
    ui.unsaved.hidden = !unsaved;
    if (unsaved) ui.message.textContent = '';
  }

  const open = () => run(async () => {
    // Asking what to do with the changes comes with #9. Until then they must not vanish.
    if (isUnsaved()) throw 'Save your changes before opening another document';
    const chosen = await openDocument();
    if (!chosen) return '';
    const opened = parse(chosen.text);
    // The editor is built before the old one goes, so a failure leaves that one in place.
    const element = document.createElement('div');
    const editor = new Editor({
      element, extensions: [...extensions, editing], content: opened.root.toJSON(), onUpdate: showUnsaved,
      editorProps: { attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Document text' } },
    });
    file?.editor.destroy();
    file = { path: chosen.path, hash: chosen.hash, saved: chosen.text, opened, editor };
    ui.canvas.replaceChildren(element);
    ui.canvas.hidden = false;
    ui.name.replaceChildren(pathText(chosen.path.split('/').at(-1)!));
    ui.save.disabled = false;
    ui.onOpened();
    return 'Opened';
  });

  const save = () => run(async () => {
    if (!file) return '';
    const saved = text(file);
    file.hash = (await saveDocument(file.path, saved, file.hash)).hash;
    file.saved = saved;
    // Typing may have gone on while the file was written.
    showUnsaved();
    return 'Saved';
  });

  return { open: () => void open(), save: () => void save() };
}
