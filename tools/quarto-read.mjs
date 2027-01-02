// Shows how Quarto 2 reads Markdown: its warnings and errors, and the blocks it finds.
//   npm run -s quarto-read -- 'a *b' '"שלום" -- סוף'     each argument is a document
//   npm run -s quarto-read < file.qmd
//   npm run -s quarto-read -- --outline '- a\n  > b'    what holds what, on one line; \n is a line ending
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { env, programs } from './toolchain.mjs';

/** `blocks` is undefined when Quarto refused the document. */
export async function quartoRead(text) {
  const { quarto } = programs('quarto', 'pandoc');
  // As Quarto names it in its messages. Windows may give the short form, such as RUNNER~1, which only `native` resolves.
  const folder = realpathSync.native(mkdtempSync(join(tmpdir(), 'qve-read-')));
  try {
    writeFileSync(join(folder, 'x.qmd'), text);
    const log = await new Promise((done) => {
      execFile(quarto, ['render', 'x.qmd', '--to', 'json'], { cwd: folder, env: { ...env, NO_COLOR: '1' }, timeout: 30_000 },
        (error, out, err) => done(out + err + (error && !err ? error.message : '')));
    });
    let blocks;
    try {
      ({ blocks } = JSON.parse(readFileSync(join(folder, 'x.json'), 'utf8')));
    } catch { /* Nothing was written; `problems` says why. */ }
    return { problems: (log.match(/(?:Error|Warning): .*/gi) ?? []).map((line) => line.replaceAll(folder, '')), blocks };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** Reads many documents, a few at a time, in order. */
export async function quartoReadAll(texts, atOnce = 8) {
  const results = [];
  let next = 0;
  await Promise.all(Array.from({ length: atOnce }, async () => {
    while (next < texts.length) {
      const i = next++;
      results[i] = await quartoRead(texts[i]);
    }
  }));
  return results;
}

const MARKS = { Strong: 'strong', Emph: 'emphasis', Strikeout: 'strikeout', Superscript: 'superscript', Subscript: 'subscript' };
const inlineOutline = (inlines) => inlines.map(({ t, c }) => {
  if (t === 'Str') return c;
  if (t === 'Space') return ' ';
  if (t === 'SoftBreak') return '⏎';
  return MARKS[t] ? `<${MARKS[t]} ${inlineOutline(c)}>` : `<${t}>`;
}).join('');

/** What holds what: paragraphs in round brackets, lists as `*[… | …]` or `1[… | …]`, and quotes as `>[…]`. */
const outline = (blocks) => blocks.map(({ t, c }) => {
  if (t === 'Para' || t === 'Plain') return `(${inlineOutline(c)})`;
  if (t === 'BlockQuote') return `>[${outline(c)}]`;
  if (t === 'BulletList') return `*[${c.map(outline).join(' | ')}]`;
  if (t === 'OrderedList') return `${c[0][0]}[${c[1].map(outline).join(' | ')}]`;
  if (t === 'Header') return `#${c[0]}(${inlineOutline(c[2])})`;
  if (t === 'Div') return `:::[${outline(c[1])}]`;
  return t;
}).join(' ');

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const given = process.argv.slice(2);
  const short = given[0] === '--outline';
  if (short) given.shift();
  const texts = given.length ? given.map((text) => (short ? text.replaceAll('\\n', '\n') : text)) : [readFileSync(0, 'utf8')];
  (await quartoReadAll(texts)).forEach(({ problems, blocks }, i) => {
    console.log(JSON.stringify(texts[i]));
    for (const problem of problems) console.log(`  ${problem}`);
    if (short) console.log(`  ${blocks ? outline(blocks) : 'refused'}`);
    else for (const block of blocks ?? []) console.log(`  ${JSON.stringify(block)}`);
  });
}
