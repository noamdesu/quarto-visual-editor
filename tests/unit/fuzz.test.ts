// Makes random edits and asks Quarto 2 whether the saved file says what the editor showed.
// `npm run test:fuzz` makes many, from a new seed. FUZZ_SEED and FUZZ_COUNT repeat a run.
// It can't tell `--` from the dash it may become, or see a space added beside a construct.
import { Transform } from '@tiptap/pm/transform';
import type { Node } from '@tiptap/pm/model';
import { EditorState, NodeSelection, TextSelection, type Transaction } from '@tiptap/pm/state';
import { expect, test } from 'vitest';
import { parse, serialize } from '../../src/editor/document';
import { setDirection } from '../../src/editor/override';
// @ts-expect-error plain JavaScript tool
import { quartoReadAll } from '../../tools/quarto-read.mjs';

const seed = Number(process.env.FUZZ_SEED ?? 1);
const count = Number(process.env.FUZZ_COUNT ?? 200);

let state = seed;
/** Mulberry32: seeds next to each other give unrelated runs. */
const random = (below: number) => {
  state = (state + 0x6d2b79f5) | 0;
  let mixed = Math.imul(state ^ (state >>> 15), state | 1);
  mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
  return ((mixed ^ (mixed >>> 14)) >>> 0) % below;
};
const pick = <T>(list: readonly T[]) => list[random(list.length)]!;

const TYPED = ['*', '_', '"', "'", '`', '$', '[', ']', '{', '}', '<', '>', '@', '#', '-', '.', '~', '^', '\\', '|', ':', '(', ')', '!', '&',
  'amp;', '=', '+', '1', 'a', 'b', 'שׁ', 'ם', 'ע', 'ر', 'مَ', ' ', ' ', ' ', '  ', '--', '...', '::: ', '- ', '1. ', '# ', '/', '%', ';',
  'x@y', '{{<', '>}}'];
const DOCUMENTS = [
  'אחת\\\nשתיים -- סוף...\n\nثلاثة  \nأربعة 1--5', 'ראה [^1]: כאן\n\nwait...what "q"\n\nא\\\n[@smith2020] ב', 'שלום [@smith2020] عالم',
  'אחת שתיים\nשלוש *ארבע* חמש', 'word @said1978 [p. 4] "quoted text" it\'s\n2 * 3 end', 'س `code` ص\\*ع -- ت', 'א _ב_ ג $x$ ד',
  'plain words only here', 'a^2 and b^3 ~c d~ [ל](u) ו',
];

interface Edited { shown: string[]; saved: string; plain: string; reopened: string }
function edit(source: string): Edited {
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
}

// Both sides as plain text: a construct is ◊, and a hard break at the edge of a paragraph is dropped, as saving does.
const compact = (text: string) => text.replace(/^[\s⏎]+|[\s⏎]+$/g, '').replace(/⏎/g, '◊')
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/–/g, '--').replace(/—/g, '---').replace(/…/g, '...').replace(/\s/g, '');
const shownText = (paragraph: Node) => compact(paragraph.children
  .map((node) => (node.isText ? node.text! : /^(?:\\| +)[\r\n]+$/.test(node.attrs.source) ? '⏎' : '◊')).join(''));
type Inline = { t: string; c?: any };
const inlineText = (inlines: Inline[]): string => inlines.map(({ t, c }) => {
  if (t === 'Str') return c as string;
  if (t === 'Space' || t === 'SoftBreak') return ' ';
  if (t === 'Span' && c[0][2].some(([name]: [string]) => name === 'dir')) return inlineText(c[1]);
  if (t === 'Quoted') return c[0].t === 'DoubleQuote' ? `"${inlineText(c[1])}"` : `'${inlineText(c[1])}'`;
  return '◊';
}).join('');

test(`Quarto reads ${count} random edits as they were shown (FUZZ_SEED=${seed} FUZZ_COUNT=${count})`, async () => {
  const cases = Array.from({ length: count }, () => edit(pick(DOCUMENTS)));
  const read: { problems: string[]; blocks?: Inline[] }[] = await quartoReadAll(cases.map(({ saved }) => saved));
  // A phrase that cuts through a dash, a quotation or the like needs escapes, which Auto then can't tell from the user's own.
  const onlyAdded = ({ plain, saved }: Edited) => {
    const bare = saved.replace(/^::: \{dir="..."\}\n|\n:::$/gm, '').replace(/\]\{dir="..."\}/, '');
    return bare === plain || Array.from({ length: bare.length }, (_, i) => i).some((i) => bare[i] === '[' && bare.slice(0, i) + bare.slice(i + 1) === plain);
  };
  const exact = cases.filter(onlyAdded);
  expect(exact.length).toBeGreaterThan(count / 2);
  expect(exact.filter(({ plain, reopened }) => plain !== reopened).slice(0, 10)).toEqual([]);
  const wrong = cases.flatMap(({ shown, saved }, i) => {
    const { problems, blocks } = read[i]!;
    const found = blocks?.flatMap((block) => (block.t === 'Div' ? block.c[1] as Inline[] : [block])).map(({ t, c }) => (t === 'Para' ? compact(inlineText(c)) : `(${t})`));
    return problems.length || JSON.stringify(found) !== JSON.stringify(shown) ? [{ saved, shown, found, problems }] : [];
  });
  expect(wrong.sort((a, b) => a.saved.length - b.saved.length).slice(0, 10)).toEqual([]);
}, 120_000);
