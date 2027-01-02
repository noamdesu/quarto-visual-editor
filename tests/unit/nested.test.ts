// Blocks that hold others, and formatted text, as saving handles them before the window shows them.
import { readdirSync, readFileSync } from 'node:fs';
import type { Node } from '@tiptap/pm/model';
import { Transform } from '@tiptap/pm/transform';
import { describe, expect, test } from 'vitest';
import { parse, serialize } from '../../src/editor/document';
import { pieces, startsWithWord } from '../../src/editor/inline';
import type { Visual } from '../../src/editor/visual';
import { edited, type Hands } from '../harness/edit';
import { timeOf } from '../harness/time';

const EVERYTHING: Visual = new Set(['quote', 'list', 'marks'] as const);

const corpus = readdirSync('fixtures/corpus').map((name) => ({
  name, text: new TextDecoder('utf-8', { ignoreBOM: true }).decode(readFileSync(`fixtures/corpus/${name}`)),
}));

/** What holds what. Text stands for itself, formatting is in angle brackets, and a raw block is `?`. */
function outline(node: Node): string {
  const inside = () => node.children.map(outline).join(' ');
  if (node.isText) return node.marks.reduceRight((text, { type }) => `<${type.name} ${text}>`, node.text!);
  switch (node.type.name) {
    case 'paragraph': return `(${node.children.map(outline).join('')})`;
    case 'protected': return `«${node.attrs.source}»`;
    case 'source': return '?';
    case 'quote': return `>[${inside()}]`;
    case 'list': return `${node.attrs.start ?? '*'}[${node.children.map(outline).join(' | ')}]`;
    default: return inside();
  }
}
const read = (text: string) => outline(parse(text, EVERYTHING).root);

describe('the corpus, with everything opened up', () => {
  test.each(corpus)('$name is saved as it was', ({ text }) => expect(serialize(parse(text, EVERYTHING))).toBe(text));

  test('holds nested lists and quotes, and every mark, in Hebrew, Arabic and English', () => {
    for (const language of ['', '-he', '-ar']) {
      const [front, ...rest] = read(corpus.find(({ name }) => name === `nested${language}.qmd`)!.text).split(' ');
      const shown = rest.join(' ');
      for (const part of [/\*\[[^|]*\*\[/, /1\[/, /\*\[.*>\[/, />\[\([^)]*\) >\[/, />\[.*\*\[/, /<strong/, /<emphasis/, /<strikeout/, /<superscript/, /<subscript/]) {
        expect(shown).toMatch(part);
      }
      expect([front, shown.includes('?')]).toEqual(['?', false]);
    }
  });

  test.each(corpus)('any word of $name can be replaced alone', ({ text }) => {
    const opened = parse(text, EVERYTHING);
    let at = 0;
    opened.root.descendants((node, pos, parent) => {
      if (!node.isText) return;
      let shown = pos;
      for (const piece of pieces(node.text!)) {
        // Words stand in the file in the order they are shown.
        if (startsWithWord(piece) && parent!.type.name === 'paragraph') {
          at = text.indexOf(piece, at);
          // Inside locked text the same word may come first.
          const saved = ['מילה', 'كلمة'].map((word) => {
            const tr = new Transform(opened.root).replaceWith(shown, shown + piece.length, opened.root.type.schema.text(word, node.marks));
            return serialize({ ...opened, root: tr.doc }).replace(word, piece);
          });
          expect(saved).toEqual([text, text]);
        }
        shown += piece.length;
      }
    });
  });
});

describe('what is opened up is what Quarto 2 reads', () => {
  // Each was compared with what Quarto 2 makes of it. nested-fuzz.test.ts asks it about many more.
  test.each([
    ['> א\n>\n> ב\n', '>[(א) (ב)]'], ['> أ\n\n> ب\n', '>[(أ)] >[(ب)]'], ['> א\nב\n', '>[(א\nב)]'], ['> - أ\nب\n', '>[*[(أ\nب)]]'],
    ['- א\n  - ב\n    1. ג\n', '*[(א) *[(ב) 1[(ג)]]]'], ['- أ\n\n    ب\n', '*[(أ) (ب)]'], ['- א\n* ב\n', '*[(א)] *[(ב)]'],
    ['3. أ\n4. ب\n', '3[(أ) | (ب)]'], ['א\n- ב\n', '(א) *[(ב)]'], ['- أ\n\n ب\n', '*[(أ)] ?'], ['- א\n-\n- ב\n', '*[(א) | () | (ב)]'],
    ['- # א\n- ب\n', '*[? | (ب)]'],
    ['א **ב _ג_** ד', '(א <strong ב ><strong <emphasis ג>> ד)'], ['ا^2^ ~~ب~~ ه~3~', '(ا<superscript 2> <strikeout ب> ه<subscript 3>)'],
  ])('%j', (text, shown) => expect(read(text)).toBe(shown));

  test.each([
    // Quarto 2 reads some of these otherwise than they look, and refuses others.
    ['a line without all of its prefixes', '> - א\n> ב\n'], ['a tab after the marker', '-\tأ\n\n\tب\n'], ['code that runs out of a quote', '> ```\n> א\n\nب\n'],
    ['a letter as a number', 'a. א\nb. ب\n'], ['a comment that runs out of a list', '- א <!-- x\n\ny -->\n'], ['a rule', '* * *\n'],
    ['two quotes in an item', '- > א\n\n  > ב\n'], ['a number that is set in', '1. أ\n  2. ب\n'], ['a line below an empty line of a quote', '> א\n>\nב\n'], ['the same in a nested one', '> >\n2. أ\n'],
  ])('a block in doubt stays locked: %s', (_, text) => expect(read(text)).toContain('?'));

  test.each(['***א***', '*أ **ب***', '`א`', '[أ](x)'])('a construct that is no mark, or in doubt, stays locked: %s', (text) => {
    expect(read(text)).not.toContain('<');
  });
});

test.each(['> א\n\n- **ب**\n', '1. _א_ ב\n'])('the window does not open any of it up yet: %j', (text) => {
  const { root } = parse(text);
  root.descendants((node) => {
    expect(['paragraph', 'source', 'protected', 'text']).toContain(node.type.name);
    expect(node.marks).toEqual([]);
  });
});

const both = (from: string, to: string) => ({ type }: Hands) => type(from, to);

describe('an edit inside a block that another holds changes only its line', () => {
  test.each<[string, string, (hands: Hands) => void, string]>([
    ['a quote', '> אחת\n> שתיים\n', both('שתיים', 'שלוש'), '> אחת\n> שלוש\n'],
    ['a list', '- واحد\n- اثنان\n', both('اثنان', 'ثلاثة'), '- واحد\n- ثلاثة\n'],
    ['uneven prefixes', '>אחת\n>  שתיים\n> שלוש\n', both('שתיים', 'ארבע'), '>אחת\n>  ארבע\n> שלוש\n'],
    ['uneven indents and markers', '-   أ\n\n     ب\n-  ج\n', both('ب', 'د'), '-   أ\n\n     د\n-  ج\n'],
    ['a quote that leaves out its prefix', '> אחת\nשתיים\nשלוש\n', both('אחת', 'ארבע'), '> ארבע\nשתיים\nשלוש\n'],
    ['the line that leaves it out', '> واحد\nاثنان\n', both('اثنان', 'ثلاثة'), '> واحد\nثلاثة\n'],
    ['a line that is set in, but leaves the prefix out', '> 10. واحد\n  اثنان ثلاثة\n', both('ثلاثة', 'أربعة'), '> 10. واحد\n  اثنان أربعة\n'],
    ['deep inside', '- א\n  1. ב\n     > ג\n     > ד\n- ה\n', both('ד', 'ו'), '- א\n  1. ב\n     > ג\n     > ו\n- ה\n'],
    ['a CRLF file with one line in the quote', 'أ\r\n\r\n> ب ج', ({ split }) => split('ج'), 'أ\r\n\r\n> ب\r\n>\r\n> ج'],
    ['a directional div in an item', '- א\n\n  ::: {dir="rtl"}\n  abc\n  :::\n', both('abc', 'xyz'), '- א\n\n  ::: {dir="rtl"}\n  xyz\n  :::\n'],
    ['a raw block in an item', '- أ\n\n  ```r\n  x\n\n  y\n  ```\n', ({ raw }) => raw('y', 'z\nw'), '- أ\n\n  ```r\n  x\n\n  z\n  w\n  ```\n'],
  ])('%s', (_, before, edit, after) => expect(edited(before, edit, EVERYTHING)).toBe(after));

  test.each<[string, string, (hands: Hands) => void, string]>([
    ['a split in a quote', '> שלום עולם\n', ({ split }) => split('עולם'), '> שלום\n>\n> עולם\n'],
    ['a split in an item', '10. مرحبا عالم\n11. ب\n', ({ split }) => split('عالم'), '10. مرحبا\n\n    عالم\n11. ب\n'],
    ['a split before a line with no prefix', '> אחת\nשתיים\n', ({ split }) => split('\nשתיים'), '> אחת\n>\n> שתיים\n'],
    ['a paragraph added above a nested list', '- أ\n  - ب\n', ({ add }) => add('أ', 'جديد'), '- أ\n\n  جديد\n  - ب\n'],
    ['a paragraph added to a quote in an item', '- > א\n  > ב\n', ({ add }) => add('א', 'חדש'), '- > א\n  > ב\n  >\n  > חדש\n'],
    ['the first paragraph of an item dropped', '- أ\n\n  ب\n', ({ drop }) => drop('أ'), '- ب\n'],
    ['the last one of a quote dropped', '> א\n>\n> ב\n\nג\n', ({ drop }) => drop('ב'), '> א\n\nג\n'],
    ['the text of an item emptied', '- א\n- ב\n', ({ type }) => type('א', ''), '- \n- ב\n'],
    ['text after `>` with no space', '>- أ\n', ({ add }) => add('أ', 'ب'), '>- أ\n>\n>   ب\n'],
  ])('paragraphs come and go: %s', (_, before, edit, after) => expect(edited(before, edit, EVERYTHING)).toBe(after));

  test.each([['> ציטוט\n', 'ציטוט', '> ', '> \\> \n'], ['- بند\n', 'بند', '- ب', '- \\- ب\n'], ['> א\nב\n', 'ב', '2. ב', '> א\n> 2. ב\n']])(
    'typed text stays text: %j', (before, from, to, after) => expect(edited(before, both(from, to), EVERYTHING).replace(/ +$/gm, '')).toBe(after.replace(/ +$/gm, '')));

  test.each(['\u200f', '\u2067'])('no bidi control is added, and none is lost: %j', (control) => {
    const text = `> - שלום${control} mixed عربي\n`;
    expect(edited(text, both('mixed', `new${control}`), EVERYTHING)).toBe(text.replace('mixed', 'new'));
  });
});

test.each(['> - א ב\n>\n>   ג\n', '1. أ **ب**\n   > ج\n2. د\n'])('undoing every edit by hand gives back the original: %j', (text) => {
  const opened = parse(text, EVERYTHING);
  const tr = new Transform(opened.root);
  const words: number[] = [];
  opened.root.descendants((node, at) => { if (node.isText) words.push(at); });
  for (const at of words) tr.insert(at, opened.root.type.schema.text('x'));
  expect(serialize({ ...opened, root: tr.doc })).not.toBe(text);
  for (const step of [...tr.steps.keys()].reverse()) tr.step(tr.steps[step]!.invert(tr.docs[step]!));
  expect(serialize({ ...opened, root: tr.doc })).toBe(text);
});

describe('formatted text keeps the delimiters it had', () => {
  test.each<[string, string, (hands: Hands) => void, string]>([
    ['both kinds of bold', 'א **שלום** __עולם__ ב\n', ({ type }) => { type('שלום', 'היי'); type('עולם', 'חבר'); }, 'א **היי** __חבר__ ב\n'],
    ['both kinds of italic', 'أ *مرحبا* _عالم_ ب\n', ({ type }) => { type('مرحبا', 'أهلا'); type('عالم', 'صديق'); }, 'أ *أهلا* _صديق_ ب\n'],
    ['bold in italic, and italic in bold', '_א **ב**_ **_ג_** ד\n', both('ד', 'ה'), '_א **ב**_ **_ג_** ה\n'],
    ['italic in bold, when its text changes', '**_ب_** __*ج*__\n', ({ type }) => { type('ب', 'د'); type('ج', 'ه'); }, '**_د_** __*ه*__\n'],
    ['the rest', 'א^2^ ~~ב~~ ג~3~ ד\n', ({ type }) => { type('2', '4'); type('ב', 'ה'); type('3', '5'); }, 'א^4^ ~~ה~~ ג~5~ ד\n'],
    ['escapes and quotations in it', 'أ **ب\\*ج "د"** ه\n', both('ه', 'و'), 'أ **ب\\*ج "د"** و\n'],
    ['a locked construct in it', '**א [ב](x) ג** ד\n', both('ג', 'ה'), '**א [ב](x) ה** ד\n'],
    ['over two lines of a quote', '> أ **ب\n> ج** د\n', both('ج', 'ه'), '> أ **ب\n> ه** د\n'],
    ['a blank at its end goes outside', 'א **ב ג**ד\n', both('ג', ''), 'א **ב** ד\n'],
    ['nothing left in it', 'أ **ب** ج\n', both('ب', ''), 'أ  ج\n'],
    ['a letter beside `_`', 'א _ב_ ג\n', both(' ג', 'ג'), 'א *ב*ג\n'],
    ['a star beside a star', '**أ *ب* ج**\n', both(' ج', ''), '**أ _ب_**\n'],
    ['a typed star at its end', '*ב* ג\n', both('ב', 'ב*'), '*ב\\** ג\n'],
    ['a typed star in it', '*א ב* ג\n', both('ב', 'x*y'), '*א x\\*y* ג\n'],
    ['a space in superscript', 'أ^بج^ د\n', both('بج', 'ب ج'), 'أ^ب\\ ج^ د\n'],
    ['a split in it', '**אחת שתיים**\n', ({ split }) => split('שתיים'), '**אחת**\n\n**שתיים**\n'],
  ])('%s', (_, before, edit, after) => expect(edited(before, edit, EVERYTHING)).toBe(after));
});

test.each([['אחת', 'שתיים'], ['واحد', 'اثنان']])('a line with no prefix gets all of them when lines are added around it: %s', (one, two) => {
  const opened = parse(`> 2. ${one}\n${two}\n`, EVERYTHING);
  const tr = new Transform(opened.root);
  tr.doc.descendants((node, at) => {
    if (node.type.name !== 'paragraph') return;
    tr.insert(at + 1 + node.content.size, node.type.schema.text('x')).setNodeAttribute(at, 'direction', 'ltr');
  });
  expect(serialize({ ...opened, root: tr.doc })).toBe(`> 2. ::: {dir="ltr"}\n>    ${one}\n>    ${two}x\n>    :::\n`);
});

test.each([['ב', 'ג', 'ד'], ['ب', 'ج', 'د']])('formatting that overlaps other formatting is closed and opened again beside text: %s', (one, two, three) => {
  const opened = parse(`**${one} _${two}_** ${three}\n`, EVERYTHING);
  // All but the first letter and the blank after it.
  const tr = new Transform(opened.root).addMark(3, 6, opened.root.type.schema.mark('strikeout'));
  const saved = serialize({ ...opened, root: tr.doc });
  expect(saved).toBe(`**${one} ~~_${two}_~~** ~~${three}~~\n`);
});

test('a mark that ends in an escaped delimiter is opened up again', () => expect(read('*ב\\** _ج\\__')).toBe('(<emphasis ב*> <emphasis ج_>)'));

describe('the time to read a document is in proportion to its length', () => {
  const time = (text: string) => timeOf(() => parse(text, EVERYTHING));

  test.each([
    ['quotes in quotes', '> ', 'א'], ['lists in lists', '- ', 'أ'], ['both', '> - ', 'א'], ['marks', '**_', 'أ'], ['marks that close', '*a* _b_ ', 'א'],
    ['lines of a list', '- א **ב**\n', ''], ['lines of a quote', '> أ\n', ''], ['quotes in doubt', '> ```r\n', ''], ['lists in doubt', '- א\n  \tב\n', ''],
    ['comments left open', '> א <!--\n', ''], ['quotes and lists by turns', '> أ\n- ب\n', ''], ['loose items', '- א\n\n  ב\n\n', ''],
  ])('%s', (_, piece, end) => {
    const [short, long] = [500, 8000].map((times) => time(`${piece.repeat(times)}${end}`));
    // Sixteen times the length. In proportion to its square it would be 256, so there is room for what varies.
    expect(long! / Math.max(short!, 5)).toBeLessThan(80);
  });

  test('a list nested as deep as it is long', () => {
    const nested = (depth: number) => Array.from({ length: depth }, (_, i) => `${'  '.repeat(i)}- א`).join('\n');
    expect(time(nested(400))).toBeLessThan(500);
    expect(serialize(parse(nested(400), EVERYTHING))).toBe(nested(400));
  });
});
