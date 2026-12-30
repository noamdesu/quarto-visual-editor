// Asks Quarto 2 to read edited documents. QVE_QUARTO and QVE_QUARTO_TOOLS name it, as for `npm run test:render`.
import { execFile } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { parse } from '../../src/editor/document';
import { edited } from '../harness/edit';

let folder: string;
beforeAll(() => { folder = mkdtempSync(join(tmpdir(), 'qve-edited-')); });
afterAll(() => rmSync(folder, { recursive: true, force: true }));

const PATH = [process.env.QVE_QUARTO_TOOLS, process.env.PATH].filter(Boolean).join(delimiter);
let count = 0;
/** What Quarto 2 makes of a document: its warnings and errors, and the blocks it read. */
async function read(text: string): Promise<{ problems: string[]; blocks: { t: string; c: any }[] | undefined }> {
  const name = `${count += 1}`;
  writeFileSync(join(folder, `${name}.qmd`), text);
  const log = await new Promise<string>((done) => {
    execFile(process.env.QVE_QUARTO ?? 'q2', ['render', `${name}.qmd`, '--to', 'json'], {
      cwd: folder, env: { ...process.env, PATH, NO_COLOR: '1' }, timeout: 30_000,
    }, (error, out, err) => done(out + err + (error && !err ? error.message : '')));
  });
  let blocks;
  try {
    blocks = JSON.parse(readFileSync(join(folder, `${name}.json`), 'utf8')).blocks;
  } catch { /* Nothing was written; `problems` says why. */ }
  return { problems: (log.match(/(?:Error|Warning): .*/gi) ?? []).map((line) => line.replaceAll(join(folder, name), '')), blocks };
}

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
  const [old, now] = await Promise.all([read(text), read(after)]);
  expect(now.problems).toEqual(old.problems);
  expect(now.blocks === undefined).toBe(old.blocks === undefined);
});

describe('Quarto reads typed text as it was typed', () => {
  test.concurrent.each([
    'snake_case ו-שלום_עולם', 'C# 2 * 3 a@b.com', '*נטוי* _مائل_ **עבה**', '[א](ב) ![ג] ^[د]', '$5 ו-$6', '`x` \\alpha C:\\x', 'צה"ל "ציטוט" \'א\'',
    "ג'ורג' it's", '@smith [@כהן] -@x', '{{< meta x >}} {.a}', '<b>x</b> <!-- y --> &amp;', 'H~2~O x^2^ ~~א~~', 'a -- b --- c... d', '# כותרת', '- بند',
    '1. פריט', '> اقتباس', '---', '::: {.a}', '| א | ב |', ': הגדרה', '$$x$$', '(@a) x', '+ a', '~~~ r', '```{r}',
  ])('%s', async (typed) => {
    const { problems, blocks } = await read(edited('ראשונה\n', ({ add }) => add('ראשונה', typed)));
    expect(problems).toEqual([]);
    expect(blocks!.map((block) => [block.t, plain(block.c)])).toEqual([['Para', 'ראשונה'], ['Para', typed]]);
  });
});
