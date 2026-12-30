// Shows how Quarto 2 reads Markdown: its warnings and errors, and the blocks it finds.
//   npm run -s quarto-read -- 'a *b' '"שלום" -- סוף'     each argument is a document
//   npm run -s quarto-read < file.qmd
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { env, programs } from './toolchain.mjs';

/** `blocks` is undefined when Quarto refused the document. */
export async function quartoRead(text) {
  const { quarto } = programs('quarto', 'pandoc');
  const folder = mkdtempSync(join(tmpdir(), 'qve-read-'));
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

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const texts = process.argv.length > 2 ? process.argv.slice(2) : [readFileSync(0, 'utf8')];
  (await quartoReadAll(texts)).forEach(({ problems, blocks }, i) => {
    console.log(JSON.stringify(texts[i]));
    for (const problem of problems) console.log(`  ${problem}`);
    for (const block of blocks ?? []) console.log(`  ${JSON.stringify(block)}`);
  });
}
