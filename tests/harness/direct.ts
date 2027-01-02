/** Selects text and sets its direction the way the window does, without a window. */
import { EditorState, NodeSelection, TextSelection, type Transaction } from '@tiptap/pm/state';
import { expect } from 'vitest';
import { parse, serialize } from '../../src/editor/document';
import { undoHistory } from '../../src/editor/history';
import { setDirection } from '../../src/editor/override';
import { setLevel } from '../../src/editor/style';
import type { BlockDirection } from '../../src/editor/direction';

export function opened(source: string) {
  const file = parse(source);
  let state = EditorState.create({ doc: file.root, plugins: undoHistory.config.addProseMirrorPlugins!.call({} as never) });
  /** Where `text` is shown, raw blocks and constructs included. */
  const find = (text: string): [number, number] => {
    let place: [number, number] | undefined;
    state.doc.descendants((node, at) => {
      if (place) return;
      if (node.isText && node.text!.includes(text)) place = [at + node.text!.indexOf(text), at + node.text!.indexOf(text) + text.length];
      if (node.type.name === 'protected' && node.attrs.source === text) place = [at, at + 1];
    });
    if (!place) throw new Error(`not shown: ${text}`);
    return place;
  };
  const hands = {
    /** Puts the caret inside `text`. */
    caret: (text: string) => hands.at(find(text)[0], find(text)[0]),
    /** Selects from the start of `first` to the end of `last`. A construct alone is selected as one piece. */
    select: (first: string, last = first) => hands.at(find(first)[0], find(last)[1]),
    at(from: number, to: number) {
      const alone = from + 1 === to && state.doc.nodeAt(from)?.type.name === 'protected';
      state = state.apply(state.tr.setSelection(alone ? NodeSelection.create(state.doc, from) : TextSelection.create(state.doc, from, to)));
      return hands;
    },
    type(text: string) {
      state = state.apply(state.tr.insertText(text));
      return hands;
    },
    apply(tr: Transaction) {
      state = state.apply(tr);
      return hands;
    },
    /** Sets the direction of what is selected. */
    set(direction: BlockDirection) {
      const result = setDirection(state, file, direction);
      expect(typeof result, String(result)).toBe('object');
      state = state.apply(result as Exclude<typeof result, string>);
      state.doc.check();
      return hands;
    },
    /** Makes what is selected a heading of a level, or with 0 a paragraph. */
    style(level: number) {
      const result = setLevel(state, level);
      expect(typeof result, String(result)).toBe('object');
      state = state.apply(result as Exclude<typeof result, string>);
      state.doc.check();
      return hands;
    },
    refusal: (direction: BlockDirection) => setDirection(state, file, direction),
    saved: () => serialize({ ...file, root: state.doc }),
    get state() { return state; },
  };
  return hands;
}
