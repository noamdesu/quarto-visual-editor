import { execFile } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Transform } from '@tiptap/pm/transform';
import { describe, expect, test } from 'vitest';
import { NEW_DOCUMENT, parse, serialize } from '../../src/editor/document';
import { addLanguage, languageProblem, type Language } from '../../src/editor/language';
// @ts-expect-error plain JavaScript tool
import { env, programs } from '../../tools/toolchain.mjs';

/** What is saved after choosing a language, or why it can't be chosen. */
function choose(source: string, language: Language): string {
  const opened = parse(source);
  const problem = languageProblem(opened.root);
  if (problem) return problem;
  const tr = new Transform(opened.root);
  addLanguage(tr, language);
  tr.doc.check();
  return serialize({ ...opened, root: tr.doc });
}

describe.each<[Language, string]>([['he', 'שלום'], ['ar', 'مرحبا']])('choosing %s', (language, word) => {
  const line = `lang: ${language}`;
  // The new line goes where « » is, indented by what is between them.
  test.each([
    ['comments, quoting and key order stay', `---\ntitle:   "${word}"  # ${word}\n'b': 'x'\na: [1,  2]\n# end\n«»---\n\n${word}\n`],
    ['CRLF', `---\r\ntitle: ${word}\r\n«»---\r\n\r\n${word}\r\n`],
    ['a byte order mark', `\ufeff---\r\ntitle: ${word}\r\n«»---\r\n${word}`],
    ['a block of text at the end', `---\nabstract: |\n  ${word}\n\n«»---\n\nx\n`],
    ['settings that are all indented', `---\n  title: ${word}\n«  »---\n`],
    ['settings that are only a comment', `---\n# ${word}\n«»---\n`],
    ['bidi controls that were there', `---\ntitle: "\u200f${word}"\n«»---\n`],
    ['a new document', NEW_DOCUMENT.replace(/---\n$/, '«»---\n')],
  ])('adds one line: %s', (_, marked) => {
    const ending = marked.includes('\r') ? '\r\n' : '\n';
    expect(choose(marked.replace(/«.*»/, ''), language)).toBe(marked.replace(/«(.*)»/, `$1${line}${ending}`));
  });

  test.each([
    ['text', `${word}\n`, `---\n${line}\n---\n\n${word}\n`],
    ['CRLF', `${word}\r\n\r\n- a\r\n`, `---\r\n${line}\r\n---\r\n\r\n${word}\r\n\r\n- a\r\n`],
    ['a byte order mark', `\ufeff${word}\r\nx`, `\ufeff---\r\n${line}\r\n---\r\n\r\n${word}\r\nx`],
    ['a list first', `- ${word}\n`, `---\n${line}\n---\n\n- ${word}\n`],
    ['blank lines first', `\n\n${word}`, `---\n${line}\n---\n\n\n${word}`],
    ['a rule first', `---\n\n${word}\n`, `---\n${line}\n---\n\n---\n\n${word}\n`],
    ['an empty file', '', `---\n${line}\n---\n`],
    ['only a byte order mark', '\ufeff', `\ufeff---\n${line}\n---\n`],
  ])('adds front matter where there is none: %s', (_, source, saved) => {
    expect(choose(source, language)).toBe(saved);
  });

  test('text typed after the front matter was added is kept apart from it', () => {
    for (const source of ['', `${word}\r\n`]) {
      const opened = parse(source);
      const tr = new Transform(opened.root);
      addLanguage(tr, language);
      tr.insert(tr.doc.content.size - 1, opened.root.type.schema.text('x'));
      const ending = source ? '\r\n' : '\n';
      expect(serialize({ ...opened, root: tr.doc })).toBe(['---', line, '---', '', source ? `${word}x\r\n` : 'x'].join(ending));
    }
  });

  test.each([
    ['broken YAML', `---\ntitle: "${word}\n---\n`, /not valid YAML, near line 2/],
    ['never closed', `---\ntitle: ${word}\n\n${word}\n`, /never closed/],
    ['closed by dots', `---\ntitle: ${word}\n...\n`, /accepts only a line of ---/],
    ['a list', `---\n- ${word}\n---\n`, /Add the line lang: he or lang: ar by hand/],
    ['in braces', `---\n{title: ${word}}\n---\n`, /by hand/],
    ['a language already', `---\ntitle: ${word}\nlang: "en"\n---\n`, /already sets lang to en/],
    ['a language for Typst', `---\nformat:\n  typst:\n    lang: fa\n---\n`, /already sets lang to fa/],
    ['an empty language', `---\nlang:\n---\n`, /already has a lang/],
    ['a language in a block further down', `${word}\n\n---\nlang: ar\n---\n`, /already sets lang to ar/],
  ])('is unavailable, and says why: %s', (_, source, reason) => {
    const opened = parse(source);
    expect(languageProblem(opened.root)).toMatch(reason);
    // Whoever calls it anyway changes nothing.
    const tr = new Transform(opened.root);
    addLanguage(tr, language);
    expect(serialize({ ...opened, root: tr.doc })).toBe(source);
  });

  test('every corpus file gets one line, or front matter of its own, or a reason', () => {
    let added = 0;
    for (const name of readdirSync('fixtures/corpus')) {
      const source = new TextDecoder('utf-8', { ignoreBOM: true }).decode(readFileSync(`fixtures/corpus/${name}`));
      if (languageProblem(parse(source).root)) continue;
      added += 1;
      const saved = choose(source, language);
      const ending = /\r\n|\n/.exec(source)?.[0] ?? '\n';
      const [, mark, rest] = /^(\ufeff?)([^]*)$/.exec(source)!;
      const block = `${mark}${['---', line, '---', ''].join(ending)}`;
      expect([source, block + rest, block + ending + rest], name).toContain(saved.startsWith(block) ? saved : saved.replace(line + ending, ''));
      expect(languageProblem(parse(saved).root)).toMatch(/already sets/);
    }
    expect(added).toBeGreaterThan(20);
  });

  test.concurrent('a new document renders to PDF without a warning, empty or not', async () => {
    const written = NEW_DOCUMENT + `\n${word}\n`;
    for (const text of [NEW_DOCUMENT, written, choose(written, language)]) {
      const folder = mkdtempSync(join(tmpdir(), 'qve-new-'));
      try {
        writeFileSync(join(folder, `${word} א.qmd`), text);
        const { quarto } = programs('quarto', 'pandoc', 'typst');
        const log = await new Promise<string>((done, fail) => {
          execFile(quarto, ['render', `${word} א.qmd`, '--to', 'typst'], { cwd: folder, env: { ...env, NO_COLOR: '1', TYPST_FONT_PATHS: `${process.cwd()}/src-tauri/resources/fonts` } },
            (error, out, err) => (error ? fail(new Error(out + err)) : done(out + err)));
        });
        expect(log).not.toMatch(/warn|error/i);
        expect(readdirSync(folder)).toContain(`${word} א.pdf`);
      } finally {
        rmSync(folder, { recursive: true, force: true });
      }
    }
  }, 60_000);
});

test('a new document sets citeproc under Typst, and has somewhere to type', () => {
  expect(NEW_DOCUMENT).toBe('---\nformat:\n  typst:\n    citeproc: true\n---\n');
  const opened = parse(NEW_DOCUMENT);
  expect(opened.root.lastChild!.type.name).toBe('paragraph');
  expect(serialize(opened)).toBe(NEW_DOCUMENT);
  for (const word of ['שלום', 'مرحبا']) {
    const root = new Transform(opened.root).insert(opened.root.content.size - 1, opened.root.type.schema.text(word)).doc;
    expect(serialize({ ...opened, root })).toBe(`${NEW_DOCUMENT}\n${word}\n`);
  }
});
