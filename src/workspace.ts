import { Editor } from '@tiptap/core';
import { closeHistory, redo, undo } from '@tiptap/pm/history';
import { extensions, parse, serialize, type QmdDocument } from './editor/document';
import { directions } from './editor/directions';
import { editing } from './editor/editing';
import type { BlockDirection } from './editor/direction';
import { undoHistory } from './editor/history';
import { directionSet, setDirection } from './editor/override';
import { rawBlocks } from './editor/raw';
import { warnings } from './editor/warnings';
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
  /** Each sets the direction its `data-direction` names. */
  directions: HTMLButtonElement[];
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
export function mountWorkspace(ui: Surfaces): Record<'open' | 'save' | 'undo' | 'redo', () => void> & { direct: (direction: BlockDirection) => void } {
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

  function showDirection(editor: Editor): void {
    const direction = directionSet(editor.state);
    for (const button of ui.directions) button.setAttribute('aria-pressed', String(button.dataset.direction === direction));
  }

  /** Sets the direction of what is selected. */
  function direct(direction: BlockDirection): void {
    if (!file || file.editor.view.composing) return;
    const { state, view } = file.editor;
    const result = setDirection(state, file.opened, direction);
    if (typeof result === 'string') ui.message.textContent = result;
    else {
      view.dispatch(result.scrollIntoView());
      // What is typed next is a step of its own too.
      view.dispatch(closeHistory(view.state.tr));
    }
    view.focus();
  }
  for (const button of ui.directions) button.addEventListener('click', () => direct(button.dataset.direction as BlockDirection));

  function changed(): void {
    showUnsaved();
    if (!file) return;
    const before = ui.warnings.querySelectorAll('li').length;
    const now = showWarnings(file);
    if (now > before) ui.message.textContent = now === 1 ? '1 warning' : `${now} warnings`;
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
      element, extensions: [...extensions, editing, undoHistory, rawBlocks, directions.configure({ projectMetadata: chosen.projectMetadata })], content: opened.root.toJSON(), onUpdate: changed,
      onTransaction: ({ editor }) => showDirection(editor),
      editorProps: { attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Document text' } },
    });
    file?.editor.destroy();
    file = { path: chosen.path, hash: chosen.hash, saved: chosen.text, opened, editor };
    ui.canvas.replaceChildren(element);
    ui.canvas.hidden = false;
    ui.name.replaceChildren(pathText(chosen.path.split('/').at(-1)!));
    ui.save.disabled = false;
    for (const button of ui.directions) button.disabled = false;
    showDirection(editor);
    ui.onOpened();
    ui.warnings.querySelector('ul')!.replaceChildren(); // Their buttons lead into the document before this one.
    const broken = showWarnings(file);
    return !broken ? 'Opened' : broken === 1 ? 'Opened with a warning' : `Opened with ${broken} warnings`;
  });

  const save = () => run(async () => {
    if (!file) return '';
    const saved = text(file);
    // Undo stops here, even when the typing goes straight on. A composition must not be disturbed.
    const { view } = file.editor;
    if (!view.composing) view.dispatch(closeHistory(view.state.tr));
    file.hash = (await saveDocument(file.path, saved, file.hash)).hash;
    file.saved = saved;
    // Typing may have gone on while the file was written.
    showUnsaved();
    return 'Saved';
  });

  const travel = (command: typeof undo) => {
    // Back to the text, where the caret now is.
    if (file && command(file.editor.state, file.editor.view.dispatch)) file.editor.view.focus();
  };

  return { open: () => void open(), save: () => void save(), undo: () => travel(undo), redo: () => travel(redo), direct };
}
