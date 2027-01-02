// Makes random edits around formatted text, and asks Quarto 2 whether it reads the result as the editor shows it.
// FUZZ_SEED and FUZZ_COUNT work as in fuzz.test.ts.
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

const MARKS: Visual = new Set(['marks'] as const);
const DOCUMENTS = [
  'אחת **שתיים שלוש** ארבע', 'واحد _اثنان_ ثلاثة *أربعة* خمسة', 'one **two _three_** four __five__', 'א ~~ב ג~~ ד^2^ ה~3~ ו',
  '_مرحبا **بكم** هنا_ نص', '**א**\nב *ג\nד* ה', 'س **ص [@smith2020] ع** ف', 'שָׁלוֹם *עוֹלָם* \\* **"ציטוט" כאן**',
];
const TYPED = ['מילה', 'كلمة', 'x', ' ', ' ', '*', '_', '**', '-', '.', 'ָ', '~', '^', '"', '1'];

/** Each letter that isn't blank, with the formatting it stands in. A construct is ◊. */
const shownText = (root: Node) => root.children.map((paragraph) => paragraph.children.flatMap((node) => {
  const marks = node.marks.map(({ type }) => type.name.slice(0, 5)).sort().join('+');
  return (node.isText ? [...node.text!.replace(/\s/g, '')] : ['◊']).map((letter) => letter + marks);
})).filter((letters) => letters.length).map((letters) => letters.join(' '));
type Inline = { t: string; c?: any };
const NAMES: Record<string, string> = { Strong: 'stron', Emph: 'empha', Strikeout: 'strik', Superscript: 'super', Subscript: 'subsc' };
const quartoText = (inlines: Inline[], around: string[] = []): string[] => inlines.flatMap(({ t, c }) => {
  const put = (text: string) => [...text].map((letter) => letter + [...new Set(around)].sort().join('+'));
  if (t === 'Str') return put((c as string).replace(/[\s\u00a0]/g, '').replace(/[‘’]/g, "'").replace(/–/g, '--').replace(/—/g, '---').replace(/…/g, '...'));
  if (t === 'Space' || t === 'SoftBreak') return [];
  if (NAMES[t]) return quartoText(c, [...around, NAMES[t]!]);
  if (t === 'Quoted') return [...put('"'), ...quartoText(c[1], around), ...put('"')];
  return put('◊');
});

function edit(root: Node): Node {
  const tr = new Transform(root);
  for (let edits = 1 + random(3); edits > 0; edits -= 1) {
    const places: number[] = [];
    tr.doc.descendants((node, at) => { if (node.isText) for (let i = 0; i <= node.text!.length; i += 1) places.push(at + i); });
    if (!places.length) break;
    const at = pick(places);
    const kind = random(8);
    const place = tr.doc.resolve(at);
    if (kind < 4) tr.insert(at, root.type.schema.text(pick(TYPED), place.marks()));
    else if (kind < 7) tr.delete(at, Math.min(place.end(), at + 1 + random(6)));
    else tr.split(at);
  }
  return tr.doc;
}

test(`Quarto reads ${count} random edits of formatted text as they are shown (FUZZ_SEED=${seed} FUZZ_COUNT=${count})`, async () => {
  const cases = Array.from({ length: count }, () => {
    const opened = parse(`${pick(DOCUMENTS)}\n`, MARKS);
    const root = edit(opened.root);
    return { before: opened.source, saved: serialize({ ...opened, root }), shown: shownText(root) };
  });
  const read: { problems: string[]; blocks?: Inline[] }[] = await quartoReadAll(cases.map(({ saved }) => saved), AT_ONCE);
  const wrong = cases.flatMap(({ before, saved, shown }, i) => {
    const found = read[i]!.blocks?.map(({ c }) => quartoText(c).join(' ')).filter(Boolean);
    return JSON.stringify(found) === JSON.stringify(shown) ? [] : [{ before, saved, shown, found, problems: read[i]!.problems }];
  });
  expect(wrong.sort((a, b) => a.saved.length - b.saved.length).slice(0, 12).map((one) => JSON.stringify(one))).toEqual([]);
}, limitFor(count));
