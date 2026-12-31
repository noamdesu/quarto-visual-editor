// Asks Quarto 2 to read edited documents.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { parse } from '../../src/editor/document';
// @ts-expect-error plain JavaScript tool
import { quartoRead } from '../../tools/quarto-read.mjs';
import { edited } from '../harness/edit';

/** The text of a paragraph, undoing only what Quarto does to quotation marks. */
const plain = (inlines: { t: string; c?: any }[]): string => inlines.map(({ t, c }) => {
  if (t === 'Str') return (c as string).replace(/[‘’]/g, "'");
  if (t === 'Space' || t === 'SoftBreak') return ' ';
  return `<${t}>`;
}).join('');

const corpus = readdirSync('fixtures/corpus').filter((name) => {
  const { root } = parse(readFileSync(`fixtures/corpus/${name}`, 'utf8'));
  return root.children.some((node) => node.type.name === 'paragraph' && /[\p{L}]{3}/u.test(node.textBetween(0, node.content.size)));
});
test.concurrent.each(corpus)('%s renders with no new warning after an edit', async (name) => {
  const text = readFileSync(`fixtures/corpus/${name}`, 'utf8');
  const { root } = parse(text);
  const paragraph = root.children.find((node) => node.type.name === 'paragraph' && /\p{L}{3}/u.test(node.textBetween(0, node.content.size)))!;
  const word = /\p{L}{3,}/u.exec(paragraph.textBetween(0, paragraph.content.size))![0];
  const after = edited(text, ({ type, add }) => {
    type(word, 'מילה كلمة');
    add('מילה', 'פסקה * حرة "כאן" $5 [א]');
  });
  const [old, now] = await Promise.all([quartoRead(text), quartoRead(after)]);
  expect(now.problems).toEqual(old.problems);
  expect(now.blocks === undefined).toBe(old.blocks === undefined);
});

describe('Quarto reads typed text as it was typed', () => {
  test.concurrent.each([
    'snake_case ו-שלום_עולם', 'C# 2 * 3 a@b.com', '*נטוי* _مائل_ **עבה**', '[א](ב) ![ג] ^[د]', '$5 ו-$6', '`x` \\alpha C:\\x', 'צה"ל "ציטוט" \'א\'',
    "ג'ורג' it's", '@smith [@כהן] -@x', '{{< meta x >}} {.a}', '<b>x</b> <!-- y --> &amp;', 'H~2~O x^2^ ~~א~~', 'a -- b --- c... d', '# כותרת', '- بند',
    '1. פריט', '> اقتباس', '---', '::: {.a}', '| א | ב |', ': הגדרה', '$$x$$', '(@a) x', '+ a', '~~~ r', '```{r}',
    // A vowel mark typed after `_` or `'`.
    'שלום_ָ', 'a_َب', "x'ָב",
  ])('%s', async (typed) => {
    const { problems, blocks } = await quartoRead(edited('ראשונה\n', ({ add }) => add('ראשונה', typed)));
    expect(problems).toEqual([]);
    expect(blocks.map((block: { t: string; c: any }) => [block.t, plain(block.c)])).toEqual([['Para', 'ראשונה'], ['Para', typed]]);
  });

  test.concurrent.each([['אחת', 'שתיים'], ['واحد', 'اثنان']])('colons at the start of a later line: %s', async (one, two) => {
    const { problems, blocks } = await quartoRead(edited(`${one}\n${two}\n`, ({ type }) => type(two, `::: ::: ${two}`)));
    expect(problems).toEqual([]);
    expect(blocks.map((block: { t: string; c: any }) => [block.t, plain(block.c)])).toEqual([['Para', `${one} ::: ::: ${two}`]]);
  });
});
