import { describe, expect, test } from 'vitest';
import cases from '../../fixtures/rtl/direction-cases.json';
import { explicitDirection, firstScript, resolveDirection, type DirectionInput } from '../../src/editor/direction';
import { parse } from '../../src/editor/document';
import { prose } from '../../src/editor/inline';
import { documentDefaults } from '../../src/editor/metadata';
import { timeOf } from '../harness/time';

describe('the shared direction cases', () => {
  test.each(cases)('$name', ({ expected, own, container, document, runs }) => {
    expect(resolveDirection({ own, container, document, runs } as DirectionInput)).toBe(expected);
  });
});

describe('what a document falls back on', () => {
  const defaults = (metadata: string, ...inherited: string[]) => documentDefaults(parse(metadata && `---\n${metadata}\n---\n\n2024\n`).root, inherited);

  test.each<[string, string[], string | null, string | null]>([
    ['title: x', [], null, null], ['', [], null, null],
    ['lang: he', [], 'rtl', 'he'], ['lang: "ar"', [], 'rtl', 'ar'], ["lang: 'ar-EG'", [], 'rtl', 'ar'], ['lang: fa', [], 'rtl', 'ar'], ['lang: yi', [], 'rtl', 'he'],
    ['lang: az-Arab', [], 'rtl', 'ar'], ['lang: en', [], 'ltr', 'la'], ['lang: ha-Latn', [], 'ltr', 'la'],
    ['dir: rtl', [], 'rtl', null], ["dir: 'rtl'", [], 'rtl', null], ['dir: "ltr"\nlang: he', [], 'ltr', 'he'], ['dir: auto\nlang: ar', [], 'rtl', 'ar'],
    // As `q2 get-config --to typst` merges them: a format's settings first within each file, and the nearest file first of all.
    ['title: x', ['lang: he\nformat: {typst: {lang: ar}}'], 'rtl', 'ar'], ['lang: he', ['format: {typst: {lang: ar}}'], 'rtl', 'he'],
    ['lang: he', ['lang: ar', 'format: {typst: {lang: fa}}'], 'rtl', 'he'], ['title: x', ['lang: he', 'lang: ar'], 'rtl', 'ar'],
    ['lang: he\nformat: {typst: {dir: rtl}}', ['dir: ltr'], 'rtl', 'he'], ['lang: ar', ['dir: ltr'], 'ltr', 'ar'], ['', ['lang: he'], 'rtl', 'he'],
    // Broken or unexpected metadata decides nothing, and doesn't stop the rest.
    ['a: [1', ['lang: ar'], 'rtl', 'ar'], ['lang: 3\ndir: [rtl]\nformat: typst', ['lang: he'], 'rtl', 'he'], ['lang: he', ['- x', '{', 'a: *b'], 'rtl', 'he'],
  ])('%j inheriting %j', (metadata, inherited, dir, script) => expect(defaults(metadata, ...inherited)).toEqual({ dir, script }));
});

describe('which letters of a paragraph count', () => {
  test.each<[string, string | null]>([
    ['**שלום** Smith', 'he'], ['*[@smith] مرحبا* Smith', 'ar'], ['[Smith](x) שלום', 'la'], ['[שלום]{dir="rtl" lang="he"} Smith', 'he'], ['~~مرحبا~~ Smith', 'ar'],
    // Neither an address nor an attribute is text.
    ['[12](https://x.com) שלום', 'he'], ['[12]{.note lang="en"} مرحبا', 'ar'], ['![12](a.png){#fig-a} שלום', 'he'], ['[12][ref] مرحبا', 'ar'],
    ['[see @smith2020, p. 3] שלום', 'he'], ['[-@smith2020; @cohen] مرحبا', 'ar'], ['@smith2020 [p. 3] שלום', 'he'], ['*see @smith2020* שלום', 'la'],
    ['`x`{.r} שלום', 'he'], ['$x$ $$y$$ مرحبا', 'ar'], ['<b>שלום</b> Smith', 'he'], ['<!-- Smith --> مرحبا', 'ar'], ['{{< meta title >}} שלום', 'he'], ['&nbsp;مرحبا', 'ar'],
    ['^[Smith] שלום', 'he'], ['[^note] مرحبا', 'ar'], ['<https://x.com> שלום', 'la'], ['\\*שלום\\* Smith', 'he'], ['[@smith] $x$ 12', null],
  ])('%j', (text, script) => expect(firstScript(prose(text))).toBe(script));

  test('it keeps every place, however deep the nesting', () => {
    for (const text of ['א [ב *ג* `d`](x "y"){dir=rtl}  \nה', 'ا **ب [@c]** ^[د]\nه', `${'['.repeat(3000)}א${']'.repeat(3000)}`]) {
      expect(prose(text)).toHaveLength(text.length);
      expect(timeOf(() => prose(text))).toBeLessThan(500);
    }
  });
});

test.each([
  ['{dir="rtl"}', 'rtl'], ["{.a dir='rtl' lang=ar}", 'rtl'], ['{#x dir=ltr}', 'ltr'], ['{lang="he"}', null], ['{title="dir=ltr" dir="rtl"}', 'rtl'], ['{data-dir=rtl}', null], ['{dir=auto}', null], ['', null],
])('an explicit direction is read in every quoting style: %s', (attributes, dir) => expect(explicitDirection(attributes)).toBe(dir));
