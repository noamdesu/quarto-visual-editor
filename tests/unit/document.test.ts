import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { parse, serialize } from '../../src/editor/document';
import { readInline } from '../../src/editor/inline';

const folder = 'fixtures/corpus/';
const corpus = readdirSync(folder).map((name) => {
  const bytes = readFileSync(folder + name);
  // ignoreBOM keeps the byte order mark in the text, as document_open does.
  return { name, bytes, text: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes) };
});

/** The blocks found, as [kind, source] pairs. */
function blocks(text: string): [string, string][] {
  return parse(text).blocks.map(({ kind, from, to }) => [kind, text.slice(from, to)]);
}

describe('the corpus', () => {
  // Keeps the coverage CORE-01.AC1 and AC7 ask for from quietly disappearing.
  test.each<[string, RegExp]>([
    ['CRLF', /\r\n/], ['LF', /[^\r]\n/], ['byte order mark', /^\ufeff/], ['no final newline', /[^\n]$/],
    ['tab', /\t/], ['trailing space', /[^ ] \r?\n/], ['hard break, spaces', /\S {2}\n/], ['hard break, backslash', /\\\n/],
    ['YAML comment', /^---\n[^]*# .*\n[^]*\n(---|\.\.\.)\n/], ['mixed list markers', /^- .*\n\* .*\n\+ /m],
    ['star emphasis', /\*\w+\*/], ['underscore emphasis', /_\w+_/], ['pipe table', /^\|:?-/m], ['grid table', /^\+=/m],
    ['callout', /\.callout-/], ['code cell', /```\{r\}/], ['shortcode', /\{\{</], ['raw Typst', /\{=typst\}/],
    ['niqqud', /[\u05b0-\u05bc]/], ['Arabic diacritics', /[\u064b-\u0652]/], ['U+200F', /\u200f/], ['U+2067', /\u2067/],
    ['lang: he', /^lang: he$/m], ['dir: rtl', /^dir: rtl$/m], ['directional div', /^::: \{dir=/m], ['directional span', /\]\{dir=/],
  ])('covers %s', (_, pattern) => {
    expect(corpus.length).toBeGreaterThanOrEqual(30);
    expect(corpus.some(({ text }) => pattern.test(text))).toBe(true);
  });

  test.each(corpus)('$name survives ten parse-and-serialize cycles', ({ bytes, text }) => {
    let current = text;
    for (let i = 0; i < 10; i += 1) current = serialize(parse(current));
    expect(Buffer.from(current, 'utf8').equals(bytes)).toBe(true);
  });

  test.each(corpus)('$name: every block maps to its exact source, and only blank space is left out', ({ text }) => {
    let rest = '';
    let at = 0;
    const { blocks, root } = parse(text);
    blocks.forEach(({ kind, from, to }, i) => {
      expect(from).toBeGreaterThanOrEqual(at);
      const source = text.slice(from, to);
      if (kind === 'paragraph') expect(readInline(source).map((part) => part.source).join('')).toBe(source);
      else expect(root.child(i).attrs).toEqual({ kind, text: source });
      rest += text.slice(at, from);
      at = to;
    });
    expect(rest + text.slice(at)).toMatch(/^\ufeff?[ \t\r\n]*$/);
  });
});

describe('blocks', () => {
  test('the Arabic fidelity fixture', () => {
    const { text } = corpus.find((f) => f.name === 'fidelity-ar.qmd')!;
    expect(blocks(text)).toEqual([
      ['metadata', '---\ntitle: "أمانة"   # تعليق\nlang: ar\n---'],
      ['paragraph', 'تذكر الفقرة الأولى C# و snake_case،\nمقسمة يدويًا على سطرين مع حاشية^[ملاحظة] ورابط إلى [الموقع][ref].'],
      ['source', '- first\n- second'],
      ['code', '```\nplain  code   without attributes\n```'],
      ['source', '::: {dir="ltr"}\nAn English paragraph in a div.\n:::'],
      ['source', '[ref]: https://example.com'],
    ]);
  });

  test('the Hebrew fidelity fixture', () => {
    const { text } = corpus.find((f) => f.name === 'fidelity-he.qmd')!;
    expect(blocks(text)).toEqual([
      ['metadata', '---\ntitle: "נאמנות"   # הערה\nlang: he\n---'],
      ['paragraph', 'הפסקה הראשונה מזכירה C# ו-snake_case,\nשבורה ידנית לשתי שורות עם הערה^[הערת שוליים] וקישור אל [האתר][ref].'],
      ['source', '- first\n- second'],
      ['code', '```\nplain  code   without attributes\n```'],
      ['source', '::: {dir="ltr"}\nAn English paragraph in a div.\n:::'],
      ['source', '[ref]: https://example.com'],
    ]);
  });

  test('CRLF and a byte order mark are not part of any block', () => {
    expect(blocks('\ufeff---\r\nlang: ar\r\n---\r\n\r\nسطر\r\nثانٍ\r\n\r\nend')).toEqual([
      ['metadata', '---\r\nlang: ar\r\n---'], ['paragraph', 'سطر\r\nثانٍ'], ['paragraph', 'end'],
    ]);
  });

  test('a div reaches its own closing fence, past nested divs, code and blank lines', () => {
    const div = ':::: {.a}\nשלום\n\n::: {.b}\nمرحبا\n:::\n\n```\n:::\n```\n::::';
    expect(blocks(`${div}\n\nafter`)).toEqual([['source', div], ['paragraph', 'after']]);
  });

  test('code reaches a closing fence at least as long as its opening one', () => {
    const code = '````{r}\n```\n\n# לא כותרת\n````';
    expect(blocks(`before\n${code}\nafter`)).toEqual([['paragraph', 'before'], ['code', code], ['paragraph', 'after']]);
  });

  test('a comment with a blank line is one block', () => {
    const comment = '<!-- הערה\n\nتعليق -->';
    expect(blocks(`${comment}\n\nafter`)).toEqual([['source', comment], ['paragraph', 'after']]);
  });

  // Each has a blank line inside, and none of it may pass for a paragraph.
  test.each<[string, string]>([
    ['code', '```\n> ```\n\nשלום\n```'],
    ['code', '```\n      ```\n\nمرحبا\n```'],
    ['source', 'טקסט\n<!-- הערה\n\nמוסתר -->'],
    ['source', 'نص <!-- تعليق\n\nمخفي --> تتمة'],
    ['source', '  <!-- a\n\nhidden -->'],
    ['source', '::: {.a}\n<!--\n:::\n\nשלום -->\n:::'],
    ['source', '<style>\n.a{}\n\n.b{}\n</style>'],
    ['source', '\\begin{tabular}{l}\nא\n\nب\n\\end{tabular}'],
    ['source', '-------------\n שם     عدد\n----- -------\nא      1\n\nب      2\n-------------'],
    ['source', '----- -------\nא      1\n\nب      2\n----- -------'],
    ['source', '- ```r\n  x\n\n  y\n  ```'],
  ])('%s with a blank line stays whole: %j', (kind, text) => {
    expect(blocks(`${text}\n\nafter`)).toEqual([[kind, text], ['paragraph', 'after']]);
  });

  test('a rule between paragraphs is not a table', () => {
    expect(blocks('א\n\n---\n\nب\n\n---\n\nג').map(([kind]) => kind)).toEqual(['paragraph', 'source', 'paragraph', 'source', 'paragraph']);
  });

  test.each(['-  ', 'i. ', '> - ', '1)\t'])('a long line of %j is read at once', (piece) => {
    const start = performance.now();
    parse(`${piece.repeat(25)}א`);
    expect(performance.now() - start).toBeLessThan(100);
  });

  test.each(['::: {.note}\nלא נסגר\n\nend', '```\nلم يغلق\n\nend'])('an unclosed fence keeps the rest together: %j', (text) => {
    expect(blocks(text).map(([, source]) => source)).toEqual([text]);
  });

  test('front matter that never closes is not metadata', () => {
    expect(blocks('---\ntitle: "לא\n\nBody.')).toEqual([['source', '---\ntitle: "לא'], ['paragraph', 'Body.']]);
  });

  test.each([
    '# כותרת', '> ציטוט', '| עמודה |', '* a', '+ a', '-', '3. a', '(a) x', '#. x', '(@ex) x', '    indented', '\tindented', ' x',
    '$$\nx\n$$', '<div>', 'א\n# כותרת', 'سطر\n- بند', 'שורה\n> ציטוט', 'א\n1. ב', '![x](y.png)', '{{< pagebreak >}}', '[^1]: הערה', '[ref]: x', ': caption', '***', '+--+', 'Setext\n===', 'שם | عدد\n---|---', 'מונח\n: הגדרה', '\\begin{x}',
  ])('is kept as source: %j', (text) => expect(blocks(text)).toEqual([['source', text]]));

  test.each(['C# and snake_case', '2024 — שלום', '2024 — مرحبا', '-5 degrees', '#hashtag', '*נטוי* start', '[@smith2020] אומר', '@said1978 يقول', '$x$ is', '[text](url) x', '3.5 grams'])(
    'is a paragraph: %j', (text) => expect(blocks(text)).toEqual([['paragraph', text]]));
});

/** A paragraph as the editor shows it, with its protected constructs in guillemets. */
function shown(text: string): string {
  let line = '';
  parse(text).root.child(0).forEach((node) => { line += node.isText ? node.text : `«${node.attrs.source}»`; });
  return line;
}

describe('inside a paragraph', () => {
  test('every citation and text range maps back to its exact source', () => {
    const text = 'שָׁלוֹם [@smith2020] مرحبًا';
    const parts = readInline(text);
    expect(parts.filter((part) => part.protected).map((part) => part.source)).toEqual(['[@smith2020]']);
    let at = 0;
    const ranges = parts.map(({ source }) => [source, at, (at += source.length)] as const);
    expect(ranges.map(([source]) => source)).toEqual(['שָׁלוֹם', ' ', '[@smith2020]', ' ', 'مرحبًا']);
    for (const [source, from, to] of ranges) expect(text.slice(from, to)).toBe(source);
  });

  test.each([
    ['הערה^[שוליים] וקישור אל [האתר][ref].', 'הערה«^[שוליים]» וקישור אל «[האתר][ref]».'],
    ['@said1978 [p. 45] טוען', '«@said1978 [p. 45]» טוען'], ['مَ@smith2020 a@b.com', 'مَ«@smith2020» a@b.com'], ['(ראה @smith2020)', '(ראה «@smith2020»)'], ['نص [English]{dir=ltr} هنا', 'نص «[English]{dir=ltr}» هنا'],
    ['א *נטוי **עבה** עוד* ב', 'א «*נטוי **עבה** עוד*» ב'], ['نص __غامق__ هنا', 'نص «__غامق__» هنا'], ['א `x*y*` ב', 'א «`x*y*`» ב'], ['س $a_b$ ص', 'س «$a_b$» ص'],
    ['א <b>ב</b> &nbsp; ג', 'א «<b>»ב«</b>» «&nbsp;» ג'], ['ר {{< meta title >}} ש', 'ר «{{< meta title >}}» ש'], ['א  \nב\\\nג', 'א«  \n»ב«\\\n»ג'],
    ['C# ו-snake_case, a@b.com, 2 * 3', 'C# ו-snake_case, a@b.com, 2 * 3'], ['א \\*ב\\* ג', 'א *ב* ג'], ['سطر\r\nثانٍ', 'سطر\nثانٍ'],
  ])('%j is shown as %j', (text, line) => expect(shown(text)).toBe(line));

  test.each(['*a ', '[', '`', '$a ', '{{< ', '~~a ', '"a ', '<!-- ', '[@a ', '``a` '])('a long run of %j is read at once', (piece) => {
    const start = performance.now();
    readInline(`${piece.repeat(5000)}א`);
    expect(performance.now() - start).toBeLessThan(500);
  });
});
