import { Editor } from '@tiptap/core';
import { closeHistory, redo, undo } from '@tiptap/pm/history';
import { comparison } from './comparison';
import { ask } from './dialog';
import { extensions, parse, serialize, type QmdDocument } from './editor/document';
import { directions } from './editor/directions';
import { editing } from './editor/editing';
import { undoHistory } from './editor/history';
import { rawBlocks } from './editor/raw';
import { warnings } from './editor/warnings';
import { openDocument, readAgain, saveDocument, type OpenedDocument } from './ipc';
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
  /** What is broken in the document, each leading to its place. */
  warnings: HTMLElement;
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

/** The one open document: opening it, saving it, and undoing and redoing its edits. */
export function mountWorkspace(ui: Surfaces): Record<'open' | 'save' | 'undo' | 'redo', () => void> {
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

  /** Returns how many there are. */
  function showWarnings({ editor }: OpenFile): number {
    const found = warnings(editor.state.doc);
    const list = ui.warnings.querySelector('ul')!;
    ui.warnings.hidden = !found.length;
    // Rebuilt only when it changes, so that a button in use keeps the focus.
    if (JSON.stringify(found.map(({ message }) => message)) === JSON.stringify([...list.children].map((item) => item.textContent))) return found.length;
    list.replaceChildren(...found.map(({ message }, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = message;
      button.addEventListener('click', () => {
        const place = warnings(editor.state.doc)[i];
        if (place) editor.commands.focus(place.at + 1);
      });
      const item = document.createElement('li');
      item.append(button);
      return item;
    }));
    return found.length;
  }

  function changed(): void {
    showUnsaved();
    if (!file) return;
    const before = ui.warnings.querySelectorAll('li').length;
    const now = showWarnings(file);
    if (now > before) ui.message.textContent = now === 1 ? '1 warning' : `${now} warnings`;
  }

  /** Puts a file in the window, in the place of the one before. Returns how many warnings it has. */
  function show(chosen: OpenedDocument): number {
    const opened = parse(chosen.text);
    // The editor is built before the old one goes, so a failure leaves that one in place.
    const element = document.createElement('div');
    const editor = new Editor({
      element, extensions: [...extensions, editing, undoHistory, rawBlocks, directions.configure({ projectMetadata: chosen.projectMetadata })], content: opened.root.toJSON(), onUpdate: changed,
      editorProps: { attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Document text' } },
    });
    file?.editor.destroy();
    file = { path: chosen.path, hash: chosen.hash, saved: chosen.text, opened, editor };
    ui.canvas.replaceChildren(element);
    ui.canvas.hidden = false;
    ui.name.replaceChildren(pathText(chosen.path.split('/').at(-1)!));
    ui.save.disabled = false;
    ui.onOpened();
    ui.warnings.querySelector('ul')!.replaceChildren(); // Their buttons lead into the document before this one.
    showUnsaved();
    return showWarnings(file);
  }

  const open = () => run(async () => {
    // Asking what to do with the changes comes with #9. Until then they must not vanish.
    if (isUnsaved()) throw 'Save your changes before opening another document';
    const chosen = await openDocument();
    if (!chosen) return '';
    const broken = show(chosen);
    return !broken ? 'Opened' : broken === 1 ? 'Opened with a warning' : `Opened with ${broken} warnings`;
  });

  /** Writes the text as it is now. Typing may go on in the meantime. */
  async function write(file: OpenFile, expectedHash: string): Promise<string> {
    const saved = text(file);
    file.hash = (await saveDocument(file.path, saved, expectedHash)).hash;
    file.saved = saved;
    showUnsaved();
    return 'Saved';
  }

  /**
   * After a refused save: if the file was changed outside the editor, asks which version to keep.
   * An answer holds only for the version it was given about.
   */
  async function settle(file: OpenFile, refusal: unknown): Promise<string> {
    // A file that can't be read can't be compared, and the refusal says what is wrong with it.
    let disk = await readAgain(file.path).catch(() => undefined);
    if (!disk || disk.hash === file.hash) throw refusal;
    const choices = [{ id: 'keep', label: 'Keep mine' }, { id: 'load', label: 'Load the disk version' }, { id: 'cancel', label: 'Cancel' }];
    for (let again = ''; ; again = ' again') {
      let choice = disk.text === text(file) ? 'keep' : await ask(`This file was changed${again} outside the editor, so your version was not saved.`, [{ id: 'compare', label: 'Compare' }, ...choices]);
      if (choice === 'compare') choice = await ask('Your version and the one on disk', choices, comparison(text(file), disk));
      if (choice === 'keep') {
        try {
          return await write(file, disk.hash);
        } catch (error) {
          const now: OpenedDocument | undefined = await readAgain(file.path).catch(() => undefined);
          if (!now || now.hash === disk.hash) throw error;
          disk = now;
        }
      } else if (choice === 'load') {
        const now = await readAgain(file.path);
        if (now.hash === disk.hash) {
          show(now);
          // The focus was in the text that is gone.
          ui.canvas.querySelector<HTMLElement>('.ProseMirror')!.focus();
          return 'Loaded the disk version';
        }
        disk = now;
      } else return 'Not saved';
    }
  }

  const save = () => run(async () => {
    if (!file) return '';
    // Undo stops here, even when the typing goes straight on. A composition must not be disturbed.
    const { view } = file.editor;
    if (!view.composing) view.dispatch(closeHistory(view.state.tr));
    const refused = file;
    return write(file, file.hash).catch((error) => settle(refused, error));
  });

  const travel = (command: typeof undo) => {
    // Back to the text, where the caret now is.
    if (file && command(file.editor.state, file.editor.view.dispatch)) file.editor.view.focus();
  };

  return { open: () => void open(), save: () => void save(), undo: () => travel(undo), redo: () => travel(redo) };
}
