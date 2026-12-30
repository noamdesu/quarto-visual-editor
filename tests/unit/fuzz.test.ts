// Makes random edits and asks Quarto 2 whether the saved file says what the editor showed.
// `npm run test:fuzz` makes many, from a new seed. FUZZ_SEED and FUZZ_COUNT repeat a run.
// It can't tell `--` from the dash it may become, or see a space added beside a construct.
import { Transform } from '@tiptap/pm/transform';
import type { Node } from '@tiptap/pm/model';
import { expect, test } from 'vitest';
import { parse, serialize } from '../../src/editor/document';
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

function edit(source: string): { shown: string[]; saved: string } {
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
  return { shown: tr.doc.children.map(shownText).filter(Boolean), saved: serialize({ ...opened, root: tr.doc }) };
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
  if (t === 'Quoted') return c[0].t === 'DoubleQuote' ? `"${inlineText(c[1])}"` : `'${inlineText(c[1])}'`;
  return '◊';
}).join('');

test(`Quarto reads ${count} random edits as they were shown (FUZZ_SEED=${seed} FUZZ_COUNT=${count})`, async () => {
  const cases = Array.from({ length: count }, () => edit(pick(DOCUMENTS)));
  const read: { problems: string[]; blocks?: Inline[] }[] = await quartoReadAll(cases.map(({ saved }) => saved));
  const wrong = cases.flatMap(({ shown, saved }, i) => {
    const { problems, blocks } = read[i]!;
    const found = blocks?.map(({ t, c }) => (t === 'Para' ? compact(inlineText(c)) : `(${t})`));
    return problems.length || JSON.stringify(found) !== JSON.stringify(shown) ? [{ saved, shown, found, problems }] : [];
  });
  expect(wrong.sort((a, b) => a.saved.length - b.saved.length).slice(0, 10)).toEqual([]);
}, 120_000);
