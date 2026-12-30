import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import cases from '../../fixtures/rtl/direction-cases.json';
// @ts-expect-error plain JavaScript tool
import { env, programs } from '../../tools/toolchain.mjs';

// The two halves of the PDF direction rule, run by the Pandoc and Typst that Quarto 2 uses.
programs('pandoc', 'typst');
const filters = 'src-tauri/resources/filters';
const named = (results: (string | null)[], of: { name: string }[]) =>
  Object.fromEntries(of.map((c, i) => [c.name, results[i]]));

test('rtl.lua matches every shared direction case', () => {
  const out = execFileSync('pandoc', ['lua', 'tests/harness/direction-filter.lua', `${filters}/rtl.lua`, 'fixtures/rtl/direction-cases.json'], { encoding: 'utf8', env });
  expect(named(JSON.parse(out), cases)).toEqual(Object.fromEntries(cases.map((c) => [c.name, c.expected])));
});

test('rtl-entries.typ finds the same first strong character', () => {
  const plain = cases.filter((c) => c.own === 'auto' && !c.container && !c.document && c.runs.length > 0 && c.runs.every((r) => r.kind === 'text'));
  const dir = mkdtempSync(join(tmpdir(), 'qve-dir-'));
  try {
    const list = plain.map((c) => JSON.stringify(c.runs.map((r) => r.text).join(''))).join(', ');
    writeFileSync(join(dir, 't.typ'), `${readFileSync(`${filters}/rtl-entries.typ`, 'utf8')}\n#metadata((${list},).map(s => repr(strong-dir(s)))) <result>\n`);
    const out = execFileSync('typst', ['eval', 'query(<result>).first().value', '--in', join(dir, 't.typ')], { encoding: 'utf8', env });
    expect(named(JSON.parse(out), plain)).toEqual(Object.fromEntries(plain.map((c) => [c.name, c.expected])));
  } finally {
    rmSync(dir, { recursive: true });
  }
});
