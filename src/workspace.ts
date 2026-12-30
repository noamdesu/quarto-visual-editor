import { Editor } from '@tiptap/core';
import { extensions, parse, serialize } from './editor/document';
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
  onOpened: () => void;
}

interface OpenFile { path: string; hash: string; source: string; editor: Editor }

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

  const open = () => run(async () => {
    const opened = await openDocument();
    if (!opened) return '';
    const { source, root } = parse(opened.text);
    // The editor is built before the old one goes, so a failure leaves that one in place.
    const element = document.createElement('div');
    const editor = new Editor({ element, extensions, content: root.toJSON(), editable: false });
    file?.editor.destroy();
    file = { path: opened.path, hash: opened.hash, source, editor };
    ui.canvas.replaceChildren(element);
    ui.canvas.hidden = false;
    ui.name.replaceChildren(pathText(opened.path.split('/').at(-1)!));
    ui.save.disabled = false;
    ui.onOpened();
    return 'Opened';
  });

  const save = () => run(async () => {
    if (!file) return '';
    const text = serialize({ source: file.source, root: file.editor.state.doc });
    file.hash = (await saveDocument(file.path, text, file.hash)).hash;
    return 'Saved';
  });

  return { open: () => void open(), save: () => void save() };
}
