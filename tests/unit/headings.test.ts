// Headings, from the file to the editor and back.
import { redo, undo } from '@tiptap/pm/history';
import { describe, expect, test } from 'vitest';
import { parse, serialize } from '../../src/editor/document';
import { setLevel } from '../../src/editor/style';
import { opened } from '../harness/direct';
import { edited } from '../harness/edit';
import { timeOf } from '../harness/time';

/** What the editor shows: `2:text` for a heading, `-` for a paragraph, `?` for a raw block. */
const shown = (source: string) => parse(source).root.children.map((node) => {
  const mark = node.type.name === 'heading' ? `${node.attrs.level}:` : node.type.name === 'paragraph' ? '-' : '?';
  return mark + node.textBetween(0, node.content.size, '', (leaf) => leaf.attrs.source as string);
});

for (const [language, word, other] of [['Hebrew', 'כותרת', 'פסקה'], ['Arabic', 'عنوان', 'فقرة']] as const) {
  describe(language, () => {
    test.each([1, 2, 3, 4, 5, 6])('a heading of level %i is shown without its markup, and keeps its style when edited', (level) => {
      const marker = '#'.repeat(level);
      for (const [before, after] of [[' ', ''], ['  ', ' '], ['\t', ''], [' ', ' {#sec-a .b}'], [' ', '  {.unnumbered}  '], [' ', `{k="${other}"}`]] as const) {
        const source = `${other}\n\n${marker}${before}${word}${after}\n\n${other}\n`;
        expect(shown(source)).toEqual([`-${other}`, `${level}:${word}`, `-${other}`]);
        expect(serialize(parse(source))).toBe(source);
        expect(edited(source, ({ type }) => type(word, `${word} x`))).toBe(`${other}\n\n${marker}${before}${word} x${after.startsWith('{') ? ` ${after}` : after}\n\n${other}\n`);
      }
    });

    test('a heading needs no blank line around it, and an edit adds none', () => {
      const source = `${other}\n# ${word}\n## b\n${other}\n\`\`\`\nx\n\`\`\`\n### c\n`;
      expect(shown(source)).toEqual([`-${other}`, `1:${word}`, '2:b', `-${other}`, '?```\nx\n```', '3:c']);
      expect(edited(source, ({ type }) => type('b', 'd'))).toBe(source.replace('b', 'd'));
      expect(edited(source, ({ drop }) => drop('b'))).toBe(source.replace('## b\n', ''));
    });

    test('what stood apart only because of a heading still does when that is gone', () => {
      expect(edited(`${other}\n# ${word}\nb\n`, ({ drop }) => drop(word))).toBe(`${other}\n\nb\n`);
    });

    test.each([
      `${word}\n===`, `${word}\n---`, `# ${word} {#x} ##`, `# ${word} {#x}{.b}`, `# ${word} {dir="rtl" .b}`, `# ${word} {.b #c}`, `# ${word} {#x-${word}}`, `# ${word} {`,
      `#${word}\n===`, `####### ${word}\n---`, `\`${word}\n# b\` c\n===`, `$$\n# ${word}\n$$`, `    # ${word}`, `# ${word} <!-- a\n\nb -->`,
      `# ${word} \`b\nc\` d`, `| a |\n|---|\n| b |\n# ${word}`, `a | b\n---|---\n1 | 2\n# ${word}`,
      `# ${word} {.b-c ._d}`, `# ${word} {- }`, `# ${word} {.b}\u00a0`, `# ${word} {dir="rtl" dir="ltr"}`, `- a\n  # ${word}`,
    ])('what Quarto 2 refuses or reads otherwise stays as it is written: %j', (source) => {
      expect(shown(source)).toEqual([`?${source}`]);
      expect(serialize(parse(source))).toBe(source);
    });

    test.each<[string, string[]]>([
      [`# ${word} ##`, [`1:${word} ##`]], [`# ${word} \\{.b\\}`, [`1:${word} {.b}`]], [`# 1. ${word}`, [`1:1. ${word}`]],
      [`# ${word} [b]{.c}`, [`1:${word} [b]{.c}`]], [`# ${word} [b]{.c} {.d}`, [`1:${word} [b]{.c}`]], [`# ${word} $x${'$'}{#b}`, [`1:${word} $x$`]],
      ['#', ['1:']], ['## {#x}', ['2:']],
      [`   ## ${word} {#x}`, [`2:${word}`]], [`a\n # ${word}\nb`, ['-a', `1:${word}`, '-b']], [`- a\n\n  # ${word}`, ['?- a', `?  # ${word}`]],
      [`# ${word}\n| a |\n|---|\n| b |`, [`1:${word}`, '?| a |\n|---|\n| b |']], [`x | y\n# ${word}`, ['-x | y', `1:${word}`]],
    ])('%s is read as Quarto 2 reads it', (source, expected) => {
      expect(shown(source)).toEqual(expected);
      expect(serialize(parse(source))).toBe(source);
    });
  });
}

describe.each([['Hebrew', 'כותרת', 'פסקה'], ['Arabic', 'عنوان', 'فقرة']])('changing the level: %s', (_, word, other) => {
  test.each([1, 2, 3, 4, 5, 6])('a paragraph becomes a heading of level %i and is turned back', (level) => {
    const source = `${other}\n\n${word} -- [@a]\n\n${other}\n`;
    const file = opened(source).caret(word).style(level);
    expect(file.saved()).toBe(source.replace(word, `${'#'.repeat(level)} ${word}`));
    expect(file.style(0).saved()).toBe(source);
  });

  test('a heading keeps its attributes and the blanks around them at another level', () => {
    expect(opened(`#  ${word}  {#sec-a k='v'}\n`).caret(word).style(3).saved()).toBe(`###  ${word}  {#sec-a k='v'}\n`);
    expect(opened(`${word}\n\n## {.b}\n`).caret(word).style(2).saved()).toBe(`## ${word}\n\n## {.b}\n`);
  });

  test('an empty one is saved only if the file had it', () => {
    const source = `# ${word}\n\n## {.b}\n\n#\n\n${other}\n`;
    expect(opened(source).select(word).type('').saved()).toBe(`## {.b}\n\n#\n\n${other}\n`);
    expect(opened(source).select(other).type('').style(1).saved()).toBe(source.replace(`\n${other}\n`, ''));
    expect(opened(source).select(word).type(other).saved()).toBe(source.replace(word, other));
  });

  test('one that is turned back has its attributes again, unless another took its name', () => {
    const source = `  #  ${word} {#sec-a .b}\n\n${other}\n`;
    const file = opened(source).caret(word).style(0);
    expect(file.saved()).toBe(`${word}\n\n${other}\n`);
    expect(file.style(2).saved()).toMatch(new RegExp(`^ *## +${word} \\{#sec-a \\.b\\}\\n`));
  });

  test('a direction set on it goes with it', () => {
    const div = `::: {dir="ltr"}\n${word}\n:::\n`;
    const file = opened(div).caret(word).style(2);
    expect(file.saved()).toBe(`## ${word} {dir="ltr"}\n`);
    expect(file.style(0).saved()).toBe(div);
    expect(opened(`# ${word} {#a dir='ltr'}\n`).caret(word).style(0).saved()).toBe(div);
  });

  test('a direction goes beside the attributes that are there, and leaves them', () => {
    for (const [attributes, directed] of [['', ' {dir="ltr"}'], [' {#a .b}', ' {#a .b dir="ltr"}'], [' {-}', ' {.unnumbered dir="ltr"}']]) {
      const file = opened(`# ${word}${attributes}\n`).caret(word).set('ltr');
      expect(file.saved()).toBe(`# ${word}${directed}\n`);
      expect(file.set('auto').saved()).toBe(`# ${word}${attributes}\n`);
    }
  });

  test('a paragraph of several lines becomes a heading of one', () => {
    expect(opened(`${word}\n${other} [a\nb](c)\\\nd  \ne\n`).caret(word).style(1).saved()).toBe(`# ${word} ${other} [a b](c) d e\n`);
  });

  test('what is text in a heading is text in a paragraph, and the other way round', () => {
    expect(opened(`# 1. ${word}\n`).caret(word).style(0).saved()).toBe(`1\\. ${word}\n`);
    expect(opened(`# # ${word}\n`).caret(word).style(0).saved()).toBe(`\\# ${word}\n`);
    expect(opened(`${word} {.b}\n`).caret(word).style(1).saved()).toBe(`# ${word} \\{.b\\}\n`);
  });

  test('without a blank line beside it, a heading that becomes a paragraph gets one', () => {
    expect(opened(`${other}\n# ${word}\n${other}\n`).caret(word).style(0).saved()).toBe(`${other}\n\n${word}\n\n${other}\n`);
    expect(opened(`\`\`\`\nx\n\`\`\`\n# ${word}\n| a |\n`).caret(word).style(0).saved()).toBe(`\`\`\`\nx\n\`\`\`\n${word}\n\n| a |\n`);
  });

  test('several blocks change together, in one step, and raw blocks between them stay', () => {
    const source = `${word}\n\n- x\n\n### ${other}\n`;
    const file = opened(source).select(word, other).style(2);
    expect(file.saved()).toBe(`## ${word}\n\n- x\n\n## ${other}\n`);
    undo(file.state, (tr) => file.apply(tr));
    expect(file.saved()).toBe(source);
    redo(file.state, (tr) => file.apply(tr));
    expect(file.saved()).toBe(`## ${word}\n\n- x\n\n## ${other}\n`);
    expect(setLevel(opened(source).caret('- x').state, 1)).toBe('Only paragraphs and headings have a style');
  });

  test('a citation does not take in the span after it', () => {
    const source = `${word}\n\n@a [x]{dir="rtl"}\n`;
    expect(edited(source.replace('a [', 'a, ['), ({ type }) => type(', ', ' '))).toBe(`${word}\n\n@a\n[x]{dir="rtl"}\n`);
    expect(edited(source.replace('@a [', '# @a, ['), ({ type }) => type(', ', ' '))).toBe(`${word}\n\n# @a<!-- --> [x]{dir="rtl"}\n`);
  });
});

test.each(['א', 'أ'])('the attributes of a heading never end up on a construct that comes to stand beside them: %s', (letter) => {
  expect(edited(`# ${letter}{.b}\n`, ({ type }) => type(letter, `${letter} [b]`))).toBe(`# ${letter} \\[b\\] {.b}\n`);
});

test.each(['# א `b\n', 'أ `x`\n# h\n', 'א `\n# h\n', '$$\n# ح\n'])('many headings are read at once: %j', (lines) => {
  expect(timeOf(() => parse(lines.repeat(1000)))).toBeLessThan(500);
});
