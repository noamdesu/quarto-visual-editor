// Makes random edits and asks Quarto 2 whether the saved file says what the editor showed.
// `npm run test:fuzz` makes many, from a new seed. FUZZ_SEED and FUZZ_COUNT repeat a run.
// It can't tell `--` from the dash it may become, or see a space added beside a construct.
import { expect, test } from 'vitest';
// @ts-expect-error plain JavaScript tool
import { quartoReadAll } from '../../tools/quarto-read.mjs';
import { compact, randomEdits, type Edited } from '../harness/fuzz';
import { limitFor } from '../harness/time';

const seed = Number(process.env.FUZZ_SEED ?? 1);
const count = Number(process.env.FUZZ_COUNT ?? 200);

type Inline = { t: string; c?: any };
const inlineText = (inlines: Inline[]): string => inlines.map(({ t, c }) => {
  if (t === 'Str') return c as string;
  if (t === 'Space' || t === 'SoftBreak') return ' ';
  if (t === 'Span' && c[0][2].some(([name]: [string]) => name === 'dir')) return inlineText(c[1]);
  if (t === 'Quoted') return c[0].t === 'DoubleQuote' ? `"${inlineText(c[1])}"` : `'${inlineText(c[1])}'`;
  return '◊';
}).join('');

test(`Quarto reads ${count} random edits as they were shown (FUZZ_SEED=${seed} FUZZ_COUNT=${count})`, async () => {
  const cases = Array.from({ length: count }, randomEdits(seed));
  const read: { problems: string[]; blocks?: Inline[] }[] = await quartoReadAll(cases.map(({ saved }) => saved));
  // A phrase that cuts through a dash, a quotation or the like needs escapes, which Auto then can't tell from the user's own.
  const onlyAdded = ({ plain, saved }: Edited) => {
    const bare = saved.replace(/^::: \{dir="..."\}\n|\n:::$/gm, '').replace(/\]\{dir="..."\}/, '')
      // A heading has it among its attributes.
      .replace(/^(#+ .*) \{dir="..."\}$/gm, '$1').replace(/^(#+ .*) dir="..."\}$/gm, '$1}');
    return bare === plain || Array.from({ length: bare.length }, (_, i) => i).some((i) => bare[i] === '[' && bare.slice(0, i) + bare.slice(i + 1) === plain);
  };
  const exact = cases.filter(onlyAdded);
  expect(exact.length).toBeGreaterThan(count / 2);
  expect(exact.filter(({ plain, reopened }) => plain !== reopened).slice(0, 10)).toEqual([]);
  const wrong = cases.flatMap(({ shown, saved }, i) => {
    const { problems, blocks } = read[i]!;
    const found = blocks?.flatMap((block) => (block.t === 'Div' ? block.c[1] as Inline[] : [block])).map(({ t, c }) => (
      t === 'Para' ? compact(inlineText(c)) : t === 'Header' ? `${c[0]}#${compact(inlineText(c[2]))}` : `(${t})`));
    return problems.length || JSON.stringify(found) !== JSON.stringify(shown) ? [{ saved, shown, found, problems }] : [];
  });
  expect(wrong.sort((a, b) => a.saved.length - b.saved.length).slice(0, 10)).toEqual([]);
}, limitFor(count));
