import { Editor } from '@tiptap/core';
import { closeHistory, redo, undo } from '@tiptap/pm/history';
import { settle } from './conflict';
import { ask, CANCEL, isAsking } from './dialog';
import { extensions, NEW_DOCUMENT, parse } from './editor/document';
import { directions } from './editor/directions';
import { editing } from './editor/editing';
import type { BlockDirection } from './editor/direction';
import type { EditorState, Transaction } from '@tiptap/pm/state';
import { undoHistory } from './editor/history';
import { directionSet, setDirection } from './editor/override';
import { levelAt, setLevel } from './editor/style';
import { addLanguage, languageProblem, type Language } from './editor/language';
import { rawBlocks } from './editor/raw';
import { warnings } from './editor/warnings';
import { answerQuit, chooseSaveTarget, closeWindow, openDocument, readAgain, saveDocument, windowReady, type OpenedDocument, type Place } from './ipc';
import { leaving } from './leaving';
import { isUnsaved, SAVED, textOf, type OpenFile } from './open-file';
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
  /** The level of the heading at the caret, or 0 for a paragraph. */
  style: HTMLSelectElement;
  /** What is broken in the document, each leading to its place. */
  warnings: HTMLElement;
  onOpened: () => void;
}

/** Messages about a file start with its path, which must not turn the sentence around. */
function explain(message: string): (string | HTMLElement)[] {
  const [, path, rest] = /^((?:\/|\\\\|[a-z]:[\\/]).*?\.\w+)(: .*)$/is.exec(message) ?? [];
  return path && rest ? [pathText(path), rest] : [message];
}

const LANGUAGES: { id: Language; label: string }[] = [{ id: 'he', label: 'Hebrew' }, { id: 'ar', label: 'Arabic' }];

/** The one open document: creating, opening, saving and closing it, setting its language, styles and directions, and undoing and redoing its edits. */
export function mountWorkspace(ui: Surfaces): Record<'start' | 'create' | 'open' | 'save' | 'saveAs' | 'setLanguage' | 'close' | 'undo' | 'redo', () => void> & { direct: (direction: BlockDirection) => void; style: (level: number) => void; quit: (attempt: number) => void } {
  let file: OpenFile | undefined;
  let busy = false;
  /** Closing or quitting, asked for while something else was under way. */
  let next: (() => Promise<string>) | undefined;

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
    if (next) await runNext(next);
  }

  /** Runs an action now, or after the one under way. */
  async function runNext(action: () => Promise<string>): Promise<void> {
    next = action;
    await run(() => {
      next = undefined;
      return action();
    });
  }

  function showUnsaved(): void {
    const unsaved = file !== undefined && isUnsaved(file);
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

  /** Shows what is set where the caret is. */
  function showFormat({ state }: Editor): void {
    ui.style.value = String(levelAt(state) ?? '');
    const direction = directionSet(state);
    for (const button of ui.directions) button.setAttribute('aria-pressed', String(button.dataset.direction === direction));
  }

  /** Changes what is selected, or says why it can't be done. */
  function format(change: (state: EditorState, file: OpenFile) => Transaction | string): void {
    if (!file || file.editor.view.composing) return;
    const { state, view } = file.editor;
    const result = change(state, file);
    if (typeof result === 'string') ui.message.textContent = result;
    else {
      view.dispatch(result.scrollIntoView());
      // What is typed next is a step of its own too.
      view.dispatch(closeHistory(view.state.tr));
    }
  }
  const focusText = () => file?.editor.view.focus();

  /** Sets the direction of what is selected. */
  function direct(direction: BlockDirection): void {
    format((state, { opened }) => setDirection(state, opened, direction));
    focusText();
  }
  /** Makes what is selected a heading of a level, or with 0 a paragraph. */
  const setStyle = (level: number) => format((state) => setLevel(state, level));
  function style(level: number): void {
    setStyle(level);
    focusText();
  }
  // With the keyboard, the arrow keys may change a closed list at each step. The focus stays there until Enter or Escape.
  let byPointer = false;
  ui.style.addEventListener('pointerdown', () => { byPointer = true; });
  ui.style.addEventListener('keydown', ({ key }) => {
    byPointer = false;
    if (key === 'Escape') focusText();
  });
  ui.style.addEventListener('change', () => {
    setStyle(Number(ui.style.value));
    // Where nothing could be changed, the list shows again what is there.
    if (file) showFormat(file.editor);
    if (byPointer) focusText();
  });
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

  /** Puts a document in the window. Returns how many warnings it has. */
  function show({ place, hash, text, projectMetadata }: Pick<OpenFile, 'place' | 'hash'> & Pick<OpenedDocument, 'text' | 'projectMetadata'>): number {
    const opened = parse(text);
    // The editor is built before the old one goes, so a failure leaves that one in place.
    const element = document.createElement('div');
    const editor = new Editor({
      element, extensions: [...extensions, editing, undoHistory, rawBlocks, directions.configure({ projectMetadata })], content: opened.root.toJSON(), onUpdate: changed,
      onTransaction: ({ editor }) => showFormat(editor),
      editorProps: { attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Document text' } },
    });
    file?.editor.destroy();
    file = { place, hash, saved: text, opened, editor };
    ui.canvas.replaceChildren(element);
    ui.canvas.hidden = false;
    ui.name.replaceChildren(place === null ? 'Untitled' : pathText(place.name));
    ui.save.disabled = false;
    for (const button of ui.directions) button.disabled = false;
    ui.style.disabled = false;
    showFormat(editor);
    ui.saveAs.disabled = false;
    showLanguage(file);
    ui.onOpened();
    ui.warnings.querySelector('ul')!.replaceChildren(); // Their buttons lead into the document before this one.
    showUnsaved();
    return showWarnings(file);
  }

  function showOpened(chosen: OpenedDocument): string {
    const broken = show({ ...chosen, place: chosen });
    return !broken ? 'Opened' : broken === 1 ? 'Opened with a warning' : `Opened with ${broken} warnings`;
  }

  /** Shows the document the window was opened for, if any. */
  const start = () => run(async () => {
    const first = await windowReady();
    return first ? showOpened(first) : '';
  });

  const create = () => run(async () => {
    const stay = await leaving('starting a new document', () => file, saveFile)();
    if (stay !== undefined) return stay;
    show({ place: null, hash: null, text: NEW_DOCUMENT, projectMetadata: [] });
    file!.editor.commands.focus('end');
    return 'New document';
  });

  const open = () => run(async () => {
    const reasonToStay = leaving('opening another document', () => file, saveFile);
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
  async function write(target: OpenFile, place: Place, expected: string | null, replace?: true): Promise<string> {
    const saved = textOf(target);
    // Undo stops here, even when the typing goes straight on. A composition must not be disturbed.
    const { view } = target.editor;
    if (!view.composing) view.dispatch(closeHistory(view.state.tr));
    const { hash, notRecorded } = await saveDocument(place.path, saved, expected, replace);
    Object.assign(target, { place, hash, saved });
    ui.name.replaceChildren(pathText(place.name));
    // Typing may have gone on while the file was written.
    showUnsaved();
    if (notRecorded) ui.error.textContent = `Saved, but not remembered as a file of yours: ${notRecorded}`;
    return SAVED;
  }

  /** Saves under the present name, whatever path leads there. */
  const writeBack = (target: OpenFile, place: Place) => write(target, place, target.hash).catch((error) => settle(target, place.path, error, {
    write: (expected) => write(target, place, expected),
    load: (disk) => {
      show({ ...disk, place: disk });
      // The focus was in the text that is gone.
      ui.canvas.querySelector<HTMLElement>('.ProseMirror')!.focus();
    },
  }));

  async function writeElsewhere(target: OpenFile): Promise<string> {
    const chosen = await chooseSaveTarget(target.place?.path ?? null);
    if (!chosen) return '';
    const { renamed, hash, isCurrent } = chosen;
    // Saving under the present name must still notice a change made outside the editor.
    if (isCurrent) return writeBack(target, chosen);
    // The system's dialog asks about the name that was typed, but knows nothing of the one with .qmd added.
    if (hash !== null && renamed) {
      const answer = await ask([pathText(chosen.name), ' already exists. Replace it?'], [CANCEL, { id: 'replace', label: 'Replace' }]);
      return answer === 'replace' ? write(target, chosen, hash, true) : '';
    }
    return write(target, chosen, hash);
  }

  /** Returns nothing when the user cancels choosing where. */
  const saveFile = (target: OpenFile) => (target.place === null ? writeElsewhere(target) : writeBack(target, target.place));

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

  /** An open question has to be answered first. */
  async function close(): Promise<void> {
    if (isAsking() || next) return;
    await runNext(async () => {
      const stay = await leaving('closing', () => file, saveFile)();
      if (stay === undefined) await closeWindow();
      return stay ?? '';
    });
  }

  /** The user's present attempt to quit. What was discarded for it isn't asked about again. */
  let quitting: { attempt: number; reasonToStay: () => Promise<string | undefined> } | undefined;

  /** Says whether the app may quit. The window stays: another one may still keep the app. */
  async function quit(attempt: number): Promise<void> {
    if (isAsking()) return void await answerQuit('stay');
    // The user can change other windows until this one is done.
    if (busy) await answerQuit('asking');
    await runNext(async () => {
      if (quitting?.attempt !== attempt) {
        quitting = { attempt, reasonToStay: leaving('quitting', () => file, saveFile, () => answerQuit('asking')) };
      }
      let stay: string | undefined = '';
      try {
        stay = await quitting.reasonToStay();
      } finally {
        await answerQuit(stay === undefined ? 'ready' : 'stay');
      }
      return stay ?? '';
    });
  }

  const travel = (command: typeof undo) => {
    // Back to the text, where the caret now is.
    if (file && !file.editor.view.composing && command(file.editor.state, file.editor.view.dispatch)) file.editor.view.focus();
  };

  return {
    start: () => void start(), close: () => void close(), quit: (attempt) => void quit(attempt),
    create: () => void create(), open: () => void open(), save: () => void save(), saveAs: () => void saveAs(), setLanguage: () => void setLanguage(),
    undo: () => travel(undo), redo: () => travel(redo), direct, style,
  };
}
