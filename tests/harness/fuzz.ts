/** Random edits of plain paragraphs, and what should come of them. */
import { Transform } from '@tiptap/pm/transform';
import type { Node } from '@tiptap/pm/model';
import { EditorState, NodeSelection, TextSelection, type Transaction } from '@tiptap/pm/state';
import { expect } from 'vitest';
import { parse, serialize } from '../../src/editor/document';
import { setDirection } from '../../src/editor/override';
import { randomFrom } from './random';

const TYPED = ['*', '_', '"', "'", '`', '$', '[', ']', '{', '}', '<', '>', '@', '#', '-', '.', '~', '^', '\\', '|', ':', '(', ')', '!', '&',
  'amp;', '=', '+', '1', 'a', 'b', 'שׁ', 'ם', 'ע', 'ر', 'مَ', ' ', ' ', ' ', '  ', '--', '...', '::: ', '- ', '1. ', '# ', '/', '%', ';',
  'x@y', '{{<', '>}}'];
const DOCUMENTS = [
  'אחת\\\nשתיים -- סוף...\n\nثلاثة  \nأربعة 1--5', 'ראה [^1]: כאן\n\nwait...what "q"\n\nא\\\n[@smith2020] ב', 'שלום [@smith2020] عالم',
  'אחת שתיים\nשלוש *ארבע* חמש', 'word @said1978 [p. 4] "quoted text" it\'s\n2 * 3 end', 'س `code` ص\\*ع -- ت', 'א _ב_ ג $x$ ד',
  'plain words only here', 'a^2 and b^3 ~c d~ [ל](u) ו',
];

export interface Edited { shown: string[]; saved: string; plain: string; reopened: string }
// Both sides as plain text: a construct is ◊, and a hard break at the edge of a paragraph is dropped, as saving does.
export const compact = (text: string) => text.replace(/^[\s⏎]+|[\s⏎]+$/g, '').replace(/⏎/g, '◊')
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/–/g, '--').replace(/—/g, '---').replace(/…/g, '...').replace(/\s/g, '');
const shownText = (paragraph: Node) => compact(paragraph.children
  .map((node) => (node.isText ? node.text! : /^(?:\\| +)[\r\n]+$/.test(node.attrs.source) ? '⏎' : '◊')).join(''));

/** Makes random edits, each from the same documents. A seed repeats them. */
export function randomEdits(seed: number): () => Edited {
  const { random, pick } = randomFrom(seed);
  const edit = (source: string): Edited => {
    const opened = parse(`${source}\n`);
    const tr = new Transform(opened.root);
    for (let edits = 1 + random(3); edits > 0; edits -= 1) {
      const places: number[] = [];
      tr.doc.descendants((node, at) => {
        if (node.isText) for (let i = 0; i <= node.text!.length; i += 1) places.push(at + i);
        else if (node.type.name === 'protected') places.push(at, at + 1);
        else if (!node.childCount) places.push(at + 1);
      });
      const at = pick(places);
      const kind = random(10);
      if (kind < 6) {
        tr.insert(at, tr.doc.type.schema.text(Array.from({ length: 1 + random(6) }, () => pick(TYPED)).join('')));
      } else if (kind < 8) {
        tr.delete(at, Math.min(tr.doc.resolve(at).end(), at + 1 + random(5)));
      } else if (kind === 8) {
        tr.split(at);
      } else if (tr.doc.childCount > 1) {
        const first = tr.doc.child(0);
        if (random(2)) tr.join(first.nodeSize);
        else tr.delete(0, first.nodeSize).insert(tr.doc.content.size, first);
      }
    }
    const shown = tr.doc.children.map(shownText).filter(Boolean);
    const plain = serialize({ ...opened, root: tr.doc });
    // Half of them get a direction by hand too, which changes nothing about the text.
    let state = EditorState.create({ doc: tr.doc });
    const places = [random(tr.doc.content.size), random(Math.min(tr.doc.content.size, random(2) ? 8 : Infinity))];
    const from = Math.min(...places);
    const apply = (direction: 'rtl' | 'ltr' | 'auto') => { state = state.apply(setDirection(state, opened, direction) as Transaction); };
    if (random(2)) {
      state = state.apply(state.tr.setSelection(TextSelection.between(tr.doc.resolve(from), tr.doc.resolve(Math.max(...places)))));
      apply(random(2) ? 'rtl' : 'ltr');
    }
    const saved = serialize({ ...opened, root: state.doc });
    const undirect = (doc: Node, file: typeof opened) => {
      state = EditorState.create({ doc });
      let tries = 0;
      for (let i = 0; i < doc.childCount; i += 1) {
        // Every paragraph as a whole, then every phrase in it.
        const place = (at: number) => { let start = 0; for (let n = 0; n < at; n += 1) start += state.doc.child(n).nodeSize; return start + 1; };
        const set = (a: number, b: number) => {
          state = state.apply(state.tr.setSelection(TextSelection.create(state.doc, a, b)));
          state = state.apply(setDirection(state, file, 'auto') as Transaction);
        };
        if (doc.child(i).type.name === 'source') return `raw: ${doc.child(i).textContent}`;
        set(place(i), place(i));
        for (let more = true; more;) {
          more = false;
          state.doc.child(i).forEach((node, at) => {
            if (more || !/^\[.*\]\{dir="(?:rtl|ltr)"\}$/s.test(node.attrs.source ?? '')) return;
            more = true;
            if ((tries += 1) > 50) throw new Error(`${node.attrs.source} keeps its direction`);
            state = state.apply(state.tr.setSelection(NodeSelection.create(state.doc, place(i) + at)));
            state = state.apply(setDirection(state, file, 'auto') as Transaction);
          });
        }
      }
      return serialize({ ...file, root: state.doc });
    };
    const file = parse(saved);
    // A space that keeps two constructs apart in the file may have become part of the text.
    expect(undirect(state.doc, opened).replace(/\s/g, '')).toBe(plain.replace(/\s/g, ''));
    return { shown, saved, plain, reopened: undirect(file.root, file) };
  };
  return () => edit(pick(DOCUMENTS));
}
