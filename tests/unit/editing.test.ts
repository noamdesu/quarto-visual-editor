import { readdirSync, readFileSync } from 'node:fs';
import { Fragment, Slice } from '@tiptap/pm/model';
import { describe, expect, test } from 'vitest';
import { parse, serialize } from '../../src/editor/document';
import { pieces, startsWithWord } from '../../src/editor/inline';
import { opened } from '../harness/direct';
import { edited, type Hands } from '../harness/edit';

const fixture = (name: string) => readFileSync(`fixtures/corpus/${name}.qmd`, 'utf8');

/** The lines that differ, as a diff shows them. */
function diff(before: string, after: string): string[] {
  const a = before.split('\n');
  const b = after.split('\n');
  let start = 0;
  while (start < Math.min(a.length, b.length) && a[start] === b[start]) start += 1;
  let end = 0;
  while (end < Math.min(a.length, b.length) - start && a.at(-1 - end) === b.at(-1 - end)) end += 1;
  return [...a.slice(start, a.length - end).map((l) => `-${l}`), ...b.slice(start, b.length - end).map((l) => `+${l}`)];
}

describe('replacing one word changes only its line', () => {
  test.each([
    ['fidelity', 'mentions', 'names',
      'The first paragraph mentions C# and snake_case text,', 'The first paragraph names C# and snake_case text,'],
    ['fidelity', 'wrapped', 'broken',
      'wrapped by hand over two lines with an inline footnote^[note] and a link to [site][ref].',
      'broken by hand over two lines with an inline footnote^[note] and a link to [site][ref].'],
    ['fidelity-he', 'מזכירה', 'מציינת', 'הפסקה הראשונה מזכירה C# ו-snake_case,', 'הפסקה הראשונה מציינת C# ו-snake_case,'],
    ['fidelity-ar', 'الأولى', 'الثانية', 'تذكر الفقرة الأولى C# و snake_case،', 'تذكر الفقرة الثانية C# و snake_case،'],
    ['niqqud', 'עוֹלָם', 'לָכֶם', 'שָׁלוֹם עוֹלָם, בְּרֵאשִׁית בָּרָא.', 'שָׁלוֹם לָכֶם, בְּרֵאשִׁית בָּרָא.'],
    ['arabic-diacritics', 'جَمِيلَةٌ', 'قَدِيمَةٌ', 'العَرَبِيَّةُ لُغَةٌ جَمِيلَةٌ، مرحبًا.', 'العَرَبِيَّةُ لُغَةٌ قَدِيمَةٌ، مرحبًا.'],
    ['bidi-controls', 'mixed', 'שונה', 'שלום\u200f! \u2067mixed نص\u2069 end\u200e.', 'שלום\u200f! \u2067שונה نص\u2069 end\u200e.'],
    ['crlf-he', 'אחת', 'שתיים', undefined, undefined],
    ['crlf-ar', 'واحدة', 'ثانية', undefined, undefined],
  ])('%s: %s', (name, from, to, before, after) => {
    const text = fixture(name);
    const saved = edited(text, ({ type }) => type(from, to));
    expect(saved).toBe(text.replace(from, to));
    if (before) expect(diff(text, saved)).toEqual([`-${before}`, `+${after}`]);
  });
});

// Golden diffs over the whole corpus: whichever word is replaced, nothing else moves.
test.each(readdirSync('fixtures/corpus').map((name) => name.replace('.qmd', '')))('any word of %s can be replaced alone', (name) => {
  const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(readFileSync(`fixtures/corpus/${name}.qmd`));
  const opened = parse(text);
  const { schema } = opened.root.type;
  opened.root.forEach((paragraph, offset, index) => {
    let at = opened.blocks[index]?.from ?? 0;
    paragraph.forEach((node, start) => {
      if (!node.isText) {
        at += (node.attrs.source as string).length;
        return;
      }
      let shown = offset + 1 + start;
      for (const piece of pieces(node.text!)) {
        if (startsWithWord(piece)) {
          // Escapes and line endings are longer in the file than on the screen.
          at = text.indexOf(piece, at);
          for (const word of ['מילה', 'كلمة']) {
            const root = opened.root.replace(shown, shown + piece.length, new Slice(Fragment.from(schema.text(word)), 0, 0));
            expect(serialize({ ...opened, root })).toBe(text.slice(0, at) + word + text.slice(at + piece.length));
          }
          at += piece.length;
        }
        shown += piece.length;
      }
    });
  });
});

describe('editing a raw block', () => {
  test.each([
    ['a div', 'לפני -- "א"\n\n\n::: {.custom   x=\'1\'}\nשלום *עולם*  \n\n- א\n* ב\n:::\nאחרי\n', 'עולם', 'חבר'],
    ['a shortcode', 'قبل\n\n{{< unknown  "قديم"   x=1 >}}\n\nبعد', 'قديم', 'جديد'],
    ['a table', '| שם | عدد |\n|---|:-:|\n| א  | 1 |\n', 'א ', 'אב'],
    ['raw Typst', 'א\n```{=typst}\n#text("مرحبا")[_x_]\n```\nב', '_x_', '*y* @z \\ $'],
    ['front matter', '---\ntitle: "أمانة"   # تعليق\nlang: ar\n---\n\nنص\n', 'أمانة', 'دقة'],
    ['a list', '\ufeff- אחת\r\n* שתיים\r\n\r\nסוף\r\n', 'שתיים', '**שלוש**'],
  ])('%s is written as it was typed, and nothing else moves', (_, text, from, to) => {
    expect(edited(text, ({ raw }) => raw(from, to))).toBe(text.replace(from, to));
  });

  test.each([
    ['a new line takes the ending beside it', '- א\r\n- ב\r\n\r\nג\n', '- ב', '- x\n- ב', '- א\r\n- x\r\n- ב\r\n\r\nג\n'],
    ['a new line in Arabic', '- أ\r\n- ب\r\n\r\nج\n', '- ب', '- x\n- ب', '- أ\r\n- x\r\n- ب\r\n\r\nج\n'],
    ['mixed endings in Hebrew', '```\r\nא\nב\r\nג\n```', 'ב', 'x\nב', '```\r\nא\nx\nב\r\nג\n```'],
    ['mixed endings stay', '```\r\nا\nب\r\nت\n```', 'ب', 'x\nب', '```\r\nا\nx\nب\r\nت\n```'],
    ['a removed line', '::: {.a}\r\nשלום\r\nعالم\r\n:::\r\n', 'שלום\n', '', '::: {.a}\r\nعالم\r\n:::\r\n'],
    ['an emptied Arabic block', 'أ\n\n- ب\n', '- ب', '', 'أ\n\n\n'],
    ['an emptied block', 'א\n```\nx\n```\nب\n', '```\nx\n```', '', 'א\n\nب\n'],
  ])('%s', (_, text, from, to, after) => expect(edited(text, ({ raw }) => raw(from, to))).toBe(after));

  test('a block and the paragraphs around it can change together', () => {
    expect(edited('שלום\n\n- א\n- ב\n\nمرحبا\n', ({ type, raw, drop }) => { type('שלום', 'a_b_'); raw('ב', 'd_e_'); drop('مرحبا'); }))
      .toBe('a_b\\_\n\n- א\n- d_e_\n');
  });

  test.each(['\u200f', '\u2067', '\u061c'])('no bidi control is added, and none is lost: %j', (control) => {
    const text = `::: {.a}\nשלום${control} mixed عربي${control}\n:::\n`;
    expect(edited(text, ({ raw }) => raw('mixed', `new${control}`))).toBe(text.replace('mixed', 'new'));
  });

  test.each([['אב', 'גד'], ['أب', 'جد']])('a line moved within the block keeps its bidi control: %s', (one, two) => {
    const line = `- ${one}\u200f x`;
    expect(edited(`${line}\n- ${two} y\n`, ({ raw }) => raw(`${line}\n- ${two} y`, `- ${two} y\n${line}`))).toBe(`- ${two} y\n${line}\n`);
  });
});

test.each(['מילה', 'كلمة'])('edits at both ends of a very long paragraph leave its middle alone: %s', (word) => {
  const middle = Array.from({ length: 1500 }, (_, i) => `${word}${i} \\*\u200f`).join(' ');
  expect(edited(`first ${middle} last\n`, ({ type }) => { type('first', 'a b'); type('last', 'c d'); })).toBe(`a b ${middle} c d\n`);
});

test.each(['כן', 'نعم'])('long repetitive text is left alone between two edits: %s', (word) => {
  const middle = Array.from({ length: 400 }, () => `${word} -- "${word}"... ${word}`).join('\n');
  expect(edited(`first\n${middle}\nlast\n`, ({ type }) => { type('first', 'a'); type('last', 'b'); })).toBe(`a\n${middle}\nb\n`);
  const many = `${`${word} -- ${word}\n\n`.repeat(1200)}`;
  expect(edited(`first\n\n${many}last\n`, ({ type }) => { type('first', 'a'); type('last', 'b'); })).toBe(`a\n\n${many}b\n`);
});

describe('splitting, joining and deleting', () => {
  test.each([
    ['a split', 'שלום עולם\n', ({ split }: Hands) => split(' עולם'), 'שלום\n\nעולם\n'],
    ['a split at a line end', 'سطر\nثانٍ\n', ({ split }: Hands) => split('\nثانٍ'), 'سطر\n\nثانٍ\n'],
    ['a split in a CRLF file', '# א\r\n\r\nשלום עולם', ({ split }: Hands) => split('עולם'), '# א\r\n\r\nשלום\r\n\r\nעולם'],
    ['a join', 'שלום\nשורה\n\n\nمرحبا\nسطر\n', ({ join }: Hands) => join('مرحبا'), 'שלום\nשורהمرحبا\nسطر\n'],
    ['a deletion', 'א\n\n\nב\n\nג\n', ({ drop }: Hands) => drop('ב'), 'א\n\nג\n'],
    ['a deletion between other blocks', '# כותרת\n\nפסקה\n\n- פריט\n', ({ drop }: Hands) => drop('פסקה'), '# כותרת\n\n- פריט\n'],
    ['a deletion at the end', '# عنوان\n\nفقرة\n', ({ drop }: Hands) => drop('فقرة'), '# عنوان\n'],
    ['a deletion at the start, after a byte order mark', '\ufeffفقرة\r\n\r\n# عنوان\r\n', ({ drop }: Hands) => drop('فقرة'), '\ufeff# عنوان\r\n'],
    ['a new paragraph', 'א\n\n\nב', ({ add }: Hands) => add('ב', 'חדש'), 'א\n\n\nב\n\nחדש'],
    ['a new paragraph before code with no blank line', 'א\n```\nx\n```\n', ({ add }: Hands) => add('א', 'جديد'), 'א\n\nجديد\n```\nx\n```\n'],
    ['a split and its undoing by hand', 'שלום עולם\r\n', ({ split, join }: Hands) => { split('עולם'); join('עולם'); }, 'שלום עולם\r\n'],
    ['an empty paragraph', 'א\n\nב\n', ({ split }: Hands) => split('ב'), 'א\n\nב\n'],
    ['a line emptied', 'אחת\nשתיים\nשלוש\n', ({ type }: Hands) => type('שתיים', ''), 'אחת\nשלוש\n'],
    ['two edits far apart', 'א ב\n\n\nג  \nד\n\nה ו\n', ({ type }: Hands) => { type('א', 'ك'); type('ו', 'ل'); }, 'ك ב\n\n\nג  \nד\n\nה ل\n'],
  ])('%s', (_, before, edit, after) => expect(edited(before, edit)).toBe(after));

  test.each([['\ufeff', '\ufeffשלום'], ['', 'مرحبا'], ['\r\n\r\n', 'שלום\r\n\r\n']])('typing into an empty file: %j', (source, saved) => {
    const opened = parse(source);
    const { schema } = opened.root.type;
    const root = schema.node('doc', null, schema.node('paragraph', null, schema.text(saved.trim())));
    expect(serialize({ ...opened, root })).toBe(saved);
  });
});

describe('typed text keeps its meaning', () => {
  // [typed, saved]. Quarto 2 itself is asked in edited-render.test.ts.
  test.each([
    ['snake_case', 'snake_case'], ['שלום_עולם', 'שלום_עולם'], ['C#', 'C#'], ['2 * 3', '2 * 3'], ['a@b.com', 'a@b.com'], ['a_b@c.com', 'a_b\\@c.com'],
    ["it's", "it's"], ['x^2', 'x^2'], ['~5', '~5'], ['a < b', 'a < b'], ['a<!b', 'a\\<!b'], ['a^~^', 'a\\^\\~^'], ['~a^b~', '\\~a\\^b~'], ['</| b>', '\\</| b>'], ['a<x@y<>', 'a\\<x@y<>'], ['<#a>', '\\<#a>'],
    ['x<5', 'x<5'], ["it's@b", "it's\\@b"], ['שׁ@b', 'שׁ\\@b'], ['مَ@b', 'مَ\\@b'], ['ש@b', 'ש@b'], ['AT&T', 'AT&T'], ['מה? כן! (אולי)', 'מה? כן! (אולי)'],
    ['*נטוי*', '\\*נטוי\\*'], ['_مائل_', '\\_مائل\\_'], ['[א]', '\\[א\\]'], ['$5', '\\$5'], ['`x`', '\\`x\\`'], ['a\\b', 'a\\\\b'],
    ['צה"ל', 'צה\\"ל'], ["ג'ורג'", "ג'ורג\\'"], ['@smith', '\\@smith'], ['@כהן', '\\@כהן'], ['{x}', '\\{x\\}'],
    ['<b>', '\\<b>'], ['&amp;', '\\&amp;'], ['H~2~O', 'H\\~2~O'], ['a -- b', 'a -\\- b'], ['...', '..\\.'], ['{{< x >}}', '\\{\\{< x >\\}\\}'],
  ])('%s', (typed, saved) => {
    expect(edited('שלום כאן עולם\n', ({ type }) => type('כאן', typed))).toBe(`שלום ${saved} עולם\n`);
    expect(edited('مرحبا هنا بكم\n', ({ type }) => type('هنا', typed))).toBe(`مرحبا ${saved} بكم\n`);
  });

  test.each([
    ['# כותרת', '\\# כותרת'], ['- פריט', '\\- פריט'], ['1. بند', '1\\. بند'], ['> اقتباس', '\\> اقتباس'], ['---', '-\\--'],
    ['::: {.a}', '\\::: \\{.a\\}'], ['| a |', '\\| a |'], ['    קוד', 'קוד'],
  ])('at the start of a paragraph: %s', (typed, saved) => {
    expect(edited('א\n', ({ add }) => add('א', typed))).toBe(`א\n\n${saved}\n`);
  });

  test.each([
    ['a hash', 'ראה # 3\n', ({ type }: Hands) => type('ראה ', ''), '\\# 3\n'],
    ['a number after a split', 'انظر 1. بند\n', ({ split }: Hands) => split('1.'), 'انظر\n\n1\\. بند\n'],
    ['a list marker on a later line', 'א\nב - ג\n', ({ type }: Hands) => type('ב ', ''), 'א\n\\- ג\n'],
    ['stars', 'א * ב * ג\n', ({ type }: Hands) => type(' ב ', 'ב'), 'א \\*ב\\* ג\n'],
    ['half a quotation', 'אמר "שלום" ויצא\n', ({ type }: Hands) => type('" ויצא', ''), 'אמר \\"שלום\n'],
    ['spaces that would make a hard break', 'א ب  ג \nד\n', ({ type }: Hands) => type('ג', ''), 'א ب \nד\n'],
    ['spaces before a line end', 'א ב ג\nד\n', ({ type }: Hands) => { type('ב', ''); type('ג', ''); }, 'א\nד\n'],
  ])('existing text that an edit would turn into markup: %s', (_, before, edit, after) => expect(edited(before, edit)).toBe(after));

  test('existing escapes, quotations and dashes stay as written', () => {
    const text = 'א \\*ב\\* "ג" -- ד\\_ה ... \'ו\' מילה\n';
    expect(edited(text, ({ type }) => type('מילה', 'كلمة'))).toBe(text.replace('מילה', 'كلمة'));
    expect(edited(text, ({ type }) => type('ג', 'شيء'))).toBe(text.replace('ג', 'شيء'));
  });

  test.each([
    ['a range', 'עמודים 1--5 כאן\n', ({ type }: Hands) => type('5', '6'), 'עמודים 1--6 כאן\n'],
    ['a dash', 'واحد---اثنان\n', ({ type }: Hands) => type('اثنان', 'ثلاثة'), 'واحد---ثلاثة\n'],
    ['an ellipsis', 'חכה...מה\n', ({ type }: Hands) => type('מה', 'מי'), 'חכה...מי\n'],
    ['a dash at a split', 'واحد -- اثنان\n', ({ split }: Hands) => split(' اثنان'), 'واحد --\n\nاثنان\n'],
    ['escaped hyphens', 'א \\-\\- ב ג\n', ({ type }: Hands) => type('ג', 'ד'), 'א \\-\\- ב ד\n'],
    ['a moved paragraph', 'אמר "שלום" -- סוף...\n\nأخيرا\n', ({ move }: Hands) => move('אמר'), 'أخيرا\n\nאמר "שלום" -- סוף...\n'],
    ['a moved construct', 'א [שלום\u200f](x)\n\nأخيرا\n', ({ move }: Hands) => move('א'), 'أخيرا\n\nא [שלום\u200f](x)\n'],
  ])('existing punctuation keeps its meaning: %s', (_, before, edit, after) => expect(edited(before, edit)).toBe(after));

  test.each([
    ['a list marker', 'אחת\\\nשתיים\n', ({ type }: Hands) => type('שתיים', '- שתיים'), 'אחת\\\n\\- שתיים\n'],
    ['a hash', 'واحد  \nاثنان\n', ({ type }: Hands) => type('اثنان', '# اثنان'), 'واحد  \n\\# اثنان\n'],
    ['a split', 'אחת\\\nשתיים\n', ({ split }: Hands) => split('שתיים'), 'אחת\n\nשתיים\n'],
    ['nothing', 'واحد  \r\nاثنان\r\n', ({ type }: Hands) => type('اثنان', ''), 'واحد\r\n'],
  ])('after a hard line break: %s', (_, before, edit, after) => expect(edited(before, edit)).toBe(after));

  test('a note does not become a definition', () => {
    expect(edited('ראה [^1]: كذا\n', ({ type }) => type('ראה ', ''))).toBe('[^1]\\: كذا\n');
    expect(edited('انظر [^1]: כאן\n', ({ type }) => type('انظر', ''))).toBe('[^1]\\: כאן\n');
  });

  test.each(['\u200f', '\u2067', '\u202b'])('no bidi control is added, and none is lost: %j', (control) => {
    const text = `שלום${control} mixed عربي\n`;
    expect(edited(text, ({ type }) => type('mixed', `new${control}`))).toBe(text.replace('mixed', 'new'));
  });

  test.each([
    ['a letter after a citation', '@smith2020 אומר\n', ({ type }: Hands) => type(' אומר', 'ב'), '@smith2020 ב\n'],
    ['a bracket after a citation', 'א [@smith2020] ב\n', ({ type }: Hands) => type(' ב', '(ב)'), 'א [@smith2020]\\(ב)\n'],
    ['a mark before a link', 'א [ب](x) ג\n', ({ type }: Hands) => type('א ', 'א!'), 'א\\![ب](x) ג\n'],
    ['a dash before a citation', 'אמר @smith2020 כאן\n', ({ type }: Hands) => type('אמר', 'قال -'), 'قال \\- @smith2020 כאן\n'],
    ['two citations brought together', 'א [@a] ו [@b]\n', ({ type }: Hands) => type(' ו ', ''), 'א [@a] [@b]\n'],
  ])('a construct survives its new neighbour: %s', (_, before, edit, after) => expect(edited(before, edit)).toBe(after));
});

describe('a paragraph that is moved and then edited keeps its punctuation', () => {
  test.each([
    ['אחת -- סוף... "כאן" א\n\nשתיים 1--5 \'שם\' ב\n', 'אחת', 'א', 'ב', 'שתיים 1--5 \'שם\' x\n\nאחת -- סוף... "כאן" x\n'],
    ['واحد -- نهاية... "هنا" أ\n\nاثنان 1--5 \'هناك\' ب\n', 'واحد', 'أ', 'ب', 'اثنان 1--5 \'هناك\' x\n\nواحد -- نهاية... "هنا" x\n'],
  ])('%j', (before, first, one, two, after) => {
    expect(edited(before, ({ move, type }) => { move(first); type(` ${one}`, ' x'); type(` ${two}`, ' x'); })).toBe(after);
  });

  test.each([['אחת', 'שתיים'], ['واحد', 'اثنان']])('and a dash typed in the other paragraph does not take its place: %s', (one, two) => {
    expect(edited(`${one} -- a b\n\n${two} c 1--5 d\n`, ({ move, type }) => { move(one); type(' c', '#--#'); type(' b', ' x'); }))
      .toBe(`${two}#-\\-# 1--5 d\n\n${one} -- a x\n`);
  });

  test.each([['אחת', 'שתיים'], ['واحد', 'اثنان']])('a direction that is set and taken away changes nothing in it: %s', (one, two) => {
    const hands = opened(`${one}\\\nx -- y...\n\n${two}  \nz 1--5\n`);
    const { state } = hands;
    const first = state.doc.child(0);
    hands.apply(state.tr.delete(0, first.nodeSize).insert(state.doc.content.size - first.nodeSize, first));
    hands.select(two).type(`${two}::: `).select('y').type('w');
    const before = hands.saved();
    expect(before).toContain('x -- w...');
    expect(before).toContain('z 1--5');
    hands.select('z 1', 'z 1--').set('ltr').set('auto');
    expect(hands.saved()).toBe(before);
  });
});

test.each(['אחת', 'واحد'])('a dash typed elsewhere than the one deleted is still two hyphens: %s', (word) => {
  expect(edited(`${word} -- b c d\n`, ({ type }) => { type(' -- ', ' '); type('c d', 'c -- d'); })).toBe(`${word} b c -\\- d\n`);
});
