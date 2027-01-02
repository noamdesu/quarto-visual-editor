// Makes random documents of blocks inside blocks, and asks Quarto 2 whether it reads them as the editor does, before and after
// an edit. FUZZ_SEED and FUZZ_COUNT work as in fuzz.test.ts.
// Left out because Quarto 2 refuses or misreads them: a number of two digits below another block, and a `>` that ends a line in a quote.
import { Transform } from '@tiptap/pm/transform';
import type { Node } from '@tiptap/pm/model';
import { expect, test } from 'vitest';
import { parse, serialize } from '../../src/editor/document';
import type { Visual } from '../../src/editor/visual';
// @ts-expect-error plain JavaScript tool
import { quartoReadAll } from '../../tools/quarto-read.mjs';
import { randomFrom } from '../harness/random';
import { limitFor } from '../harness/time';

const seed = Number(process.env.FUZZ_SEED ?? 1);
const count = Number(process.env.FUZZ_COUNT ?? 30);
/** One at a time in the usual run, so that the tests beside it that measure time aren't held up. */
const AT_ONCE = process.env.FUZZ_COUNT ? 8 : 1;
const { random, pick } = randomFrom(seed);

const NESTED: Visual = new Set(['quote', 'list'] as const);
const PREFIXES = ['> ', '> ', '>', '- ', '- ', '* ', '1. ', '2. ', '3) ', '  ', '  ', '   ', '    ', ' ', '-   '];
const WORDS = ['אחת', 'שתיים', 'واحد', 'اثنان', 'one', 'שָׁלוֹם two', 'ثلاثة שלוש'];
const line = () => {
  const kind = random(12);
  if (kind < 2) return pick(['', '', '>', '> >']);
  const prefix = Array.from({ length: random(4) }, () => pick(PREFIXES)).join('');
  return prefix + (kind === 2 ? pick(['# ', '```', '::: {.a}', ':::', '---', '-']) : '') + pick(WORDS);
};

/** What holds what, and the text of each paragraph. A raw block is `?`. */
const shape = (node: Node): string => {
  const inside = () => node.children.map(shape).filter(Boolean).join(' ');
  switch (node.type.name) {
    case 'paragraph': return node.textContent.trim() && `(${node.textContent.replace(/\s+/g, ' ').trim()})`;
    case 'source': return '?';
    case 'list': return `${node.attrs.start ?? '*'}[${node.children.map(shape).join('|')}]`;
    case 'quote': return `>[${inside()}]`;
    default: return inside();
  }
};
type Block = { t: string; c?: any };
const quartoShape = (blocks: Block[]): string => blocks.map(({ t, c }): string => {
  if (t === 'Para' || t === 'Plain') return c.length ? `(${c.map((inline: Block) => (inline.t === 'Str' ? inline.c : /^(?:Space|SoftBreak)$/.test(inline.t) ? ' ' : `<${inline.t}>`)).join('').replace(/—/g, '---').replace(/–/g, '--').replace(/\s+/g, ' ').trim()})` : '';
  if (t === 'BlockQuote') return `>[${quartoShape(c)}]`;
  if (t === 'BulletList') return `*[${c.map(quartoShape).join('|')}]`;
  if (t === 'OrderedList') return `${c[0][0]}[${c[1].map(quartoShape).join('|')}]`;
  return '?';
}).filter(Boolean).join(' ');

/** Types a word in one paragraph, splits one, or adds one. */
function edit(root: Node): Node {
  const tr = new Transform(root);
  const places: number[] = [];
  root.descendants((node, at) => { if (node.type.name === 'paragraph') for (let i = 0; i <= node.content.size; i += 1) places.push(at + 1 + i); });
  const at = pick(places);
  const { schema } = root.type;
  const kind = random(5);
  const place = tr.doc.resolve(at);
  if (kind < 2) tr.insert(at, schema.text(pick(place.parentOffset ? ['מילה', 'كلمة', '- ', '1. ', '# '] : ['מילה', '- ', '> ', '1. ', '# '])));
  else if (kind === 2) tr.split(at);
  else if (kind === 3) tr.insert(place.after(), schema.node('paragraph', null, schema.text(pick(['פסקה', 'فقرة', '2. x']))));
  else if (place.parentOffset) tr.delete(at, place.end());
  return tr.doc;
}

test(`Quarto reads ${count} random nested documents as they are shown (FUZZ_SEED=${seed} FUZZ_COUNT=${count})`, async () => {
  const cases: { text: string; shown: string }[] = [];
  let opened = 0;
  while (cases.length < count) {
    const text = `${Array.from({ length: 1 + random(7) }, line).join('\n')}\n`;
    const file = parse(text, NESTED);
    expect(serialize(file)).toBe(text);
    const shown = shape(file.root);
    // What Quarto makes of a raw block isn't known here.
    if (!/[>[]/.test(shown) || shown.includes('?')) continue;
    opened += 1;
    const root = edit(file.root);
    cases.push({ text, shown }, { text: serialize({ ...file, root }), shown: shape(root) });
  }
  const read: { problems: string[]; blocks?: Block[] }[] = await quartoReadAll(cases.map(({ text }) => text), AT_ONCE);
  const wrong = cases.flatMap(({ text, shown }, i) => {
    // What Quarto refused before the edit too says nothing about it.
    if (!read[i - (i % 2)]!.blocks) return [];
    const found = read[i]!.blocks && quartoShape(read[i]!.blocks!);
    return found === shown ? [] : [{ i, text, before: i % 2 ? cases[i - 1]!.text : undefined, shown, found, problems: read[i]!.problems }];
  });
  expect(opened).toBeGreaterThan(0);
  // As JSON, because the report would drop a `>` at the start of a line.
  expect(wrong.sort((a, b) => a.text.length - b.text.length).slice(0, 12).map((one) => JSON.stringify(one))).toEqual([]);
}, limitFor(count));
