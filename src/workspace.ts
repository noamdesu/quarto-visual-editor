import { Editor } from '@tiptap/core';
import { closeHistory, redo, undo } from '@tiptap/pm/history';
import { comparison } from './comparison';
import { ask, isAsking } from './dialog';
import { extensions, NEW_DOCUMENT, parse, serialize, type QmdDocument } from './editor/document';
import { directions } from './editor/directions';
import { editing } from './editor/editing';
import type { BlockDirection } from './editor/direction';
import { undoHistory } from './editor/history';
import { directionSet, setDirection } from './editor/override';
import { addLanguage, languageProblem, type Language } from './editor/language';
import { rawBlocks } from './editor/raw';
import { warnings } from './editor/warnings';
import { chooseSaveTarget, closeWindow, openDocument, readAgain, saveDocument, windowReady, type OpenedDocument } from './ipc';
import { pathText } from './path-text';

interface Surfaces {
  canvas: HTMLElement;
  name: HTMLElement;
  /** What just happened, announced politely. */
  message: HTMLElement;
  /** What went wrong, announced at once. */
  error: HTMLElement;
  save: HTMLButtonElement;
  saveAs: HTMLButtonElement;
  language: HTMLButtonElement;
  /** Shown while the document differs from the saved file. */
  unsaved: HTMLElement;
  /** Each sets the direction its `data-direction` names. */
  directions: HTMLButtonElement[];
  /** What is broken in the document, each leading to its place. */
  warnings: HTMLElement;
  onOpened: () => void;
}

interface OpenFile {
  /** Null until a new document is first saved. */
  path: string | null;
  hash: string | null;
  /** What the file holds now, or what a new document started as. */
  saved: string;
  opened: QmdDocument;
  editor: Editor;
}

/** Messages about a file start with its path, which must not turn the sentence around. */
function explain(message: string): (string | HTMLElement)[] {
  const [, path, rest] = /^(\/.*?\.\w+)(: .*)$/is.exec(message) ?? [];
  return path && rest ? [pathText(path), rest] : [message];
}

const nameOf = (path: string) => path.split('/').at(-1)!;

const LANGUAGES: { id: Language; label: string }[] = [{ id: 'he', label: 'Hebrew' }, { id: 'ar', label: 'Arabic' }];
const SAVED = 'Saved';
const CANCEL = { id: 'cancel', label: 'Cancel' };

/** The one open document: creating, opening, saving and closing it, setting its language and directions, and undoing and redoing its edits. */
export function mountWorkspace(ui: Surfaces): Record<'start' | 'create' | 'open' | 'save' | 'saveAs' | 'setLanguage' | 'close' | 'undo' | 'redo', () => void> & { direct: (direction: BlockDirection) => void } {
  let file: OpenFile | undefined;
  let busy = false;
  let closing = false;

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
    // The user closed the window meanwhile.
    if (closing) await close();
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

  /** The button stays reachable where it does nothing, so that it can say why. */
  function showLanguage({ editor }: OpenFile): void {
    const problem = languageProblem(editor.state.doc);
    ui.language.disabled = false;
    ui.language.setAttribute('aria-disabled', String(problem !== undefined));
    ui.language.title = problem ?? '';
  }

  function changed(): void {
    showUnsaved();
    if (!file) return;
    showLanguage(file);
    const before = ui.warnings.querySelectorAll('li').length;
    const now = showWarnings(file);
    if (now > before) ui.message.textContent = now === 1 ? '1 warning' : `${now} warnings`;
  }

  /** Text still being composed counts too, so it is brought into the document. */
  async function finishComposing({ editor: { view } }: OpenFile): Promise<void> {
    if (!view.composing) return;
    // Leaving the text ends the composition. ProseMirror reads what was composed a moment later.
    view.dom.blur();
    await new Promise((done) => setTimeout(done, 50));
    view.focus();
  }

  /**
   * Returns a check to make right before the open document goes. It gives nothing if the document may go: it has no
   * unsaved changes, or the user saved or discarded them. Otherwise it gives what to say while the document stays.
   * A save that fails throws. The user can type during any wait, so check again after one: discarding covers only
   * the text it was answered about.
   */
  function leaving(before: string): () => Promise<string | undefined> {
    let discarded: string | undefined;
    return async () => {
      for (;;) {
        if (file) await finishComposing(file);
        if (!file || !isUnsaved() || text(file) === discarded) return undefined;
        const choice = await ask(`Save your changes before ${before}?`, [
          { id: 'save', label: 'Save' }, { id: 'discard', label: 'Discard' }, CANCEL,
        ]);
        if (choice === 'discard') discarded = text(file);
        else if (choice !== 'save') return '';
        else {
          // The user may still cancel choosing where, or load another program's version instead.
          const outcome = await saveFile(file);
          if (outcome !== SAVED) return outcome;
        }
      }
    };
  }

  /** Puts a document in the window. Returns how many warnings it has. */
  function show({ path, hash, text, projectMetadata }: { path: string | null; hash: string | null; text: string; projectMetadata: string[] }): number {
    const opened = parse(text);
    // The editor is built before the old one goes, so a failure leaves that one in place.
    const element = document.createElement('div');
    const editor = new Editor({
      element, extensions: [...extensions, editing, undoHistory, rawBlocks, directions.configure({ projectMetadata })], content: opened.root.toJSON(), onUpdate: changed,
      onTransaction: ({ editor }) => showDirection(editor),
      editorProps: { attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Document text' } },
    });
    file?.editor.destroy();
    file = { path, hash, saved: text, opened, editor };
    ui.canvas.replaceChildren(element);
    ui.canvas.hidden = false;
    ui.name.replaceChildren(path === null ? 'Untitled' : pathText(nameOf(path)));
    ui.save.disabled = false;
    for (const button of ui.directions) button.disabled = false;
    showDirection(editor);
    ui.saveAs.disabled = false;
    showLanguage(file);
    ui.onOpened();
    ui.warnings.querySelector('ul')!.replaceChildren(); // Their buttons lead into the document before this one.
    showUnsaved();
    return showWarnings(file);
  }

  function showOpened(chosen: OpenedDocument): string {
    const broken = show(chosen);
    return !broken ? 'Opened' : broken === 1 ? 'Opened with a warning' : `Opened with ${broken} warnings`;
  }

  /** Shows the document the window was opened for, if any. */
  const start = () => run(async () => {
    const first = await windowReady();
    return first ? showOpened(first) : '';
  });

  const create = () => run(async () => {
    const stay = await leaving('starting a new document')();
    if (stay !== undefined) return stay;
    show({ path: null, hash: null, text: NEW_DOCUMENT, projectMetadata: [] });
    file!.editor.commands.focus('end');
    return 'New document';
  });

  const open = () => run(async () => {
    const reasonToStay = leaving('opening another document');
    const stay = await reasonToStay();
    if (stay !== undefined) return stay;
    let chosen = await openDocument();
    while (chosen) {
      // The system's dialog doesn't keep the user from typing.
      const saved = file?.saved;
      const stay = await reasonToStay();
      if (stay !== undefined) return stay;
      if (file?.saved === saved) return showOpened(chosen);
      // What was just saved may be the chosen file itself.
      chosen = await readAgain(chosen.path);
    }
    return '';
  });

  /** The document's own state changes only once the file is written. */
  async function write(target: OpenFile, path: string, expected: string | null, replace?: true): Promise<string> {
    const saved = text(target);
    // Undo stops here, even when the typing goes straight on. A composition must not be disturbed.
    const { view } = target.editor;
    if (!view.composing) view.dispatch(closeHistory(view.state.tr));
    const { hash, notRecorded } = await saveDocument(path, saved, expected, replace);
    Object.assign(target, { path, hash, saved });
    ui.name.replaceChildren(pathText(nameOf(path)));
    // Typing may have gone on while the file was written.
    showUnsaved();
    if (notRecorded) ui.error.textContent = `Saved, but not remembered as a file of yours: ${notRecorded}`;
    return SAVED;
  }

  /**
   * After a refused save: if the file was changed outside the editor, asks which version to keep.
   * An answer holds only for the version it was given about.
   */
  async function settle(target: OpenFile, path: string, refusal: unknown): Promise<string> {
    // A file that can't be read can't be compared, and the refusal says what is wrong with it.
    let disk = await readAgain(path).catch(() => undefined);
    if (!disk || disk.hash === target.hash) throw refusal;
    const choices = [{ id: 'keep', label: 'Keep mine' }, { id: 'load', label: 'Load the disk version' }, CANCEL];
    let again = '';
    const look = (now: OpenedDocument) => {
      again = now.hash === disk!.hash ? '' : ' again';
      disk = now;
    };
    for (;;) {
      let choice = disk.text === text(target) ? 'keep' : await ask(`This file was changed${again} outside the editor, so your version was not saved.`, [{ id: 'compare', label: 'Compare' }, ...choices]);
      if (choice === 'compare') choice = await ask('Your version and the one on disk', choices, comparison(text(target), disk));
      if (choice === 'keep') {
        try {
          return await write(target, path, disk.hash);
        } catch (error) {
          const now: OpenedDocument | undefined = await readAgain(path).catch(() => undefined);
          if (!now || now.hash === disk.hash) throw error;
          look(now);
        }
      } else if (choice === 'load') {
        const given = text(target);
        const now = await readAgain(path);
        await finishComposing(target);
        // The answer covers neither another version nor what was typed while the file was read.
        if (now.hash === disk.hash && text(target) === given) {
          show(now);
          // The focus was in the text that is gone.
          ui.canvas.querySelector<HTMLElement>('.ProseMirror')!.focus();
          return 'Loaded the disk version';
        }
        look(now);
      } else return 'Not saved';
    }
  }

  /** Saves under the present name, whatever path leads there. */
  const writeBack = (target: OpenFile, path: string) => write(target, path, target.hash).catch((error) => settle(target, path, error));

  async function writeElsewhere(target: OpenFile): Promise<string> {
    const chosen = await chooseSaveTarget(target.path);
    if (!chosen) return '';
    const { path, renamed, hash, isCurrent } = chosen;
    // Saving under the present name must still notice a change made outside the editor.
    if (isCurrent) return writeBack(target, path);
    // The system's dialog asks about the name that was typed, but knows nothing of the one with .qmd added.
    if (hash !== null && renamed) {
      const answer = await ask(`\u2066${nameOf(path)}\u2069 already exists. Replace it?`, [CANCEL, { id: 'replace', label: 'Replace' }]);
      return answer === 'replace' ? write(target, path, hash, true) : '';
    }
    return write(target, path, hash);
  }

  /** Returns nothing when the user cancels choosing where. */
  const saveFile = (target: OpenFile) => (target.path === null ? writeElsewhere(target) : writeBack(target, target.path));

  const save = () => run(async () => (file ? saveFile(file) : ''));

  const saveAs = () => run(async () => (file ? writeElsewhere(file) : ''));

  const setLanguage = () => run(async () => {
    if (!file) return '';
    const { editor } = file;
    const problem = languageProblem(editor.state.doc);
    if (problem) throw problem;
    const answer = await ask('Which language is this document in? This adds one line to its front matter.', [...LANGUAGES, CANCEL]);
    const language = LANGUAGES.find(({ id }) => id === answer);
    if (!language) return '';
    // One step to undo, apart from the typing before it.
    const tr = closeHistory(editor.state.tr);
    addLanguage(tr, language.id);
    editor.view.dispatch(tr);
    return `Language set to ${language.label}`;
  });

  /** If something else is under way, the window closes after it. An open question has to be answered first. */
  async function close(): Promise<void> {
    if (isAsking()) return;
    closing = true;
    await run(async () => {
      closing = false;
      const stay = await leaving('closing')();
      if (stay === undefined) await closeWindow();
      return stay ?? '';
    });
  }

  const travel = (command: typeof undo) => {
    // Back to the text, where the caret now is.
    if (file && command(file.editor.state, file.editor.view.dispatch)) file.editor.view.focus();
  };

  return {
    start: () => void start(), close: () => void close(),
    create: () => void create(), open: () => void open(), save: () => void save(), saveAs: () => void saveAs(), setLanguage: () => void setLanguage(),
    undo: () => travel(undo), redo: () => travel(redo), direct,
  };
}
