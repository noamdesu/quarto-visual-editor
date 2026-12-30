import { readFileSync } from 'node:fs';
import { undo } from '@tiptap/pm/history';
import { describe, expect, test } from 'vitest';
import { withDirection } from '../../src/editor/direction';
import { parse } from '../../src/editor/document';
import { addLanguage } from '../../src/editor/language';
import { directionSet } from '../../src/editor/override';
import { opened } from '../harness/direct';

const fixture = readFileSync('fixtures/rtl/by-hand.qmd', 'utf8');
const WORDS = [['Hebrew', 'שלום', 'עולם'], ['Arabic', 'مرحبا', 'العالم']] as const;
/** What each paragraph and raw block of a file is shown as. */
const shown = (source: string) => parse(source).root.children.map((node) => [node.attrs.direction ?? node.attrs.kind ?? 'auto', node.textContent]);

test.each<[string, 'rtl' | 'ltr' | 'auto', string]>([
  ['{dir="rtl"}', 'ltr', '{dir="ltr"}'], ["{.a dir='rtl' lang=he}", 'ltr', "{.a dir='ltr' lang=he}"], ['{ dir = rtl }', 'ltr', '{ dir = ltr }'],
  ['{#a .b}', 'rtl', '{#a .b dir="rtl"}'], ['{}', 'rtl', '{dir="rtl"}'], ['{title="dir=rtl"}', 'ltr', '{title="dir=rtl" dir="ltr"}'],
  ['{dir=rtl lang=he}', 'auto', '{lang=he}'], ['{lang=he dir="rtl"}', 'auto', '{lang=he}'], ['{.a dir=rtl lang=he}', 'auto', '{.a lang=he}'], ['{dir="rtl"}', 'auto', '{}'],
])('%s set to %s is %s', (before, direction, after) => expect(withDirection(before, direction)).toBe(after));

describe.each(WORDS)('the direction of a paragraph, set by hand: %s', (_, one, two) => {
  test('wraps only that paragraph, and Auto gives the original back', () => {
    const source = `Before.\n\nSmith ${one}  \n\n\nAfter.\n`;
    const file = opened(source).caret('Smith').set('rtl');
    expect(file.saved()).toBe(`Before.\n\n::: {dir="rtl"}\nSmith ${one}  \n:::\n\n\nAfter.\n`);
    expect(file.set('ltr').saved()).toContain('::: {dir="ltr"}\nSmith');
    expect(file.set('auto').saved()).toBe(source);
  });

  test('is read back as the paragraph it is, and Auto then still gives the original back', () => {
    for (const source of [one, `${one}\n`, `\ufeff${one} C\\# "a" 1--5\r\n${two}\r\n\r\n- a\r\n`, `---\nlang: he\n---\n${one}\n`, `\`\`\`\nx\n\`\`\`\n${one}\n\`\`\`{r}\ny\n\`\`\`\n`]) {
      const saved = opened(source).caret(one).set('ltr').saved();
      expect(shown(saved)).toContainEqual(['ltr', expect.stringContaining(one)]);
      expect(opened(saved).caret(one).set('auto').saved()).toBe(source);
      if (source.includes('\r')) expect(saved.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    }
  });

  test('changes the wrapper the file has, as it is written', () => {
    const wrapper = (dir: string) => `:::: { dir='${dir}' }\n\n${one}\n${two}\n\n::::  \n`;
    const file = opened(wrapper('rtl')).caret(two).set('ltr');
    expect(file.saved()).toBe(wrapper('ltr'));
    expect(file.set('rtl').saved()).toBe(wrapper('rtl'));
    expect(file.set('auto').saved()).toBe(`${one}\n${two}\n`);
  });

  test('editing the text leaves the wrapper as it is', () => {
    const file = opened(`a\n\n::: {dir='rtl'}\n\n${one} x\\#\n:::::\nb\n`).select(one).type(two);
    expect(file.saved()).toBe(`a\n\n::: {dir='rtl'}\n\n${two} x\\#\n:::::\nb\n`);
    expect(file.select(`${two} x#`).type('12').saved()).toBe(`a\n\n::: {dir='rtl'}\n\n12\n:::::\nb\n`);
    expect(file.caret('b').type('c').saved()).toBe(`a\n\n::: {dir='rtl'}\n\n12\n:::::\ncb\n`);
  });

  test('changes with the text at once', () => {
    const file = opened(`${one} C\\# x\r\n`).select('x').type(two).caret(two).set('rtl');
    expect(file.saved()).toBe(`::: {dir="rtl"}\r\n${one} C\\# ${two}\r\n:::\r\n`);
  });

  test('of several paragraphs is set on each, and only on those', () => {
    const source = `a\n\n${one}\n\n\n\n::: {dir='ltr'}\n${two}\n:::\n\n- raw\n\nb C\\#\n\nc\n`;
    const file = opened(source).select(one, 'b').set('rtl');
    expect(file.saved()).toBe(
      `a\n\n::: {dir="rtl"}\n${one}\n:::\n\n\n\n::: {dir='rtl'}\n${two}\n:::\n\n- raw\n\n::: {dir="rtl"}\nb C\\#\n:::\n\nc\n`);
    expect(file.set('auto').saved()).toBe(`a\n\n${one}\n\n\n\n${two}\n\n- raw\n\nb C\\#\n\nc\n`);
  });

  test('a paragraph the selection only reaches the edge of is left alone', () => {
    const file = opened(`${one}\n\n${two}\n`);
    file.at(1, file.state.doc.child(0).nodeSize + 1).set('ltr');
    expect(file.saved()).toBe(`::: {dir="ltr"}\n${one}\n:::\n\n${two}\n`);
  });

  test('without its wrapper, a blank line parts it from what it touched', () => {
    const between = (above: string, below: string) => opened(`${above}\n::: {dir="rtl"}\n${one}\n:::\n${below}\n`).caret(one).set('auto').saved();
    expect(between('a', 'b')).toBe(`a\n\n${one}\n\nb\n`);
    expect(between('- a', '- b')).toBe(`- a\n\n${one}\n\n- b\n`);
    expect(between('```\na\n```', '::: {.b}\nb\n:::')).toBe(`\`\`\`\na\n\`\`\`\n${one}\n::: {.b}\nb\n:::\n`);
    const gone = opened(`a\n::: {dir="rtl"}\n${one}\n:::\nb\n`);
    expect(gone.select(one).type('').saved()).toBe('a\n\nb\n');
  });

  test('stays with a paragraph that is split', () => {
    const file = opened(`::: {dir='rtl'}\n${one} ${two}\n:::\n`).caret(two);
    const { tr } = file.state;
    expect(file.apply(tr.split(tr.selection.from)).saved()).toBe(`::: {dir='rtl'}\n${one}\n:::\n\n::: {dir='rtl'}\n${two}\n:::\n`);
  });

  test('an empty paragraph waits for text', () => {
    const file = opened('').at(1, 1).set('rtl');
    expect(file.saved()).toBe('');
    expect(file.type(`12 ${one}`).saved()).toBe(`::: {dir="rtl"}\n12 ${one}\n:::`);
  });
});

test.each([
  '::: {dir="rtl" lang="he"}\nשלום\n:::', '::: {.a}\nمرحبا\n:::', '::: {dir="rtl"}\n- שלום\n:::', '::: {dir="rtl"}\nمرحبا\n\nالعالم\n:::',
  '::: {dir="rtl"}\n::: {dir="ltr"}\nשלום\n:::\n:::', '::: {dir="rtl"}\nمرحبا', '::: {dir="rtl"}\n:::', '::: {dir="rtl"}\n\n:::',
])('a div that says or holds more stays a raw block: %j', (source) => expect(shown(source).map(([kind]) => kind)).toEqual(['source']));

describe.each(WORDS)('the direction of a phrase, set by hand: %s', (_, one, two) => {
  test('makes one span, and Auto gives the original back', () => {
    const source = `Smith ${one} C\\# "${two}" 1--5, x@y.z *a* end.\r\nmore\r\n`;
    const file = opened(source).select(one, '5').set('rtl');
    expect(file.saved()).toBe(`Smith [${one} C\\# "${two}" 1--5]{dir="rtl"}, x@y.z *a* end.\r\nmore\r\n`);
    expect(file.set('ltr').saved()).toBe(`Smith [${one} C\\# "${two}" 1--5]{dir="ltr"}, x@y.z *a* end.\r\nmore\r\n`);
    expect(file.set('auto').saved()).toBe(source);
  });

  test('Auto still gives the original back after the file is opened again', () => {
    const source = `Smith ${one} C\\# "${two}" 1--5...\r\n2024. *a* \u200f\\-\\- end.\r\n`;
    for (const last of ['5', '2024.', ' end']) {
      const saved = opened(source).select(one, last).set('ltr').saved();
      expect(saved.match(/\]\{dir="ltr"\}/g)).toHaveLength(1);
      expect(saved.match(/\u200f/g)).toHaveLength(1);
      const file = opened(saved);
      const span = file.state.doc.firstChild!.children.find((node) => node.type.name === 'protected' && node.attrs.source.startsWith('['))!;
      expect(file.select(span.attrs.source).set('auto').saved()).toBe(source);
    }
  });

  test('changes the span the file has, as it is written, and never nests another', () => {
    const file = opened(`a [${one}]{.x dir='rtl' lang=he} b [${two}]{dir=rtl} c\n`);
    expect(file.select(`[${one}]{.x dir='rtl' lang=he}`).set('ltr').saved()).toBe(`a [${one}]{.x dir='ltr' lang=he} b [${two}]{dir=rtl} c\n`);
    expect(file.set('auto').saved()).toBe(`a [${one}]{.x lang=he} b [${two}]{dir=rtl} c\n`);
    expect(file.set('rtl').saved()).toBe(`a [${one}]{.x lang=he dir="rtl"} b [${two}]{dir=rtl} c\n`);
    expect(file.select(' b ', ' c').set('ltr').saved()).toBe(`a [${one}]{.x lang=he dir="rtl"} [b ${two} c]{dir="ltr"}\n`);
  });

  test('leaves the blanks at its edges outside, and a selection of nothing else alone', () => {
    const file = opened(`a ${one} b\n`).at(2, 4 + one.length).set('rtl');
    expect(file.saved()).toBe(`a [${one}]{dir="rtl"} b\n`);
    expect(opened(`a ${one} b\n`).at(2, 3).set('rtl').saved()).toBe(`a ${one} b\n`);
  });

  test('keeps what it cuts through from opening anything', () => {
    expect(opened(`a "${one} b" c\n`).select(one).set('rtl').saved()).toBe(`a "[${one}]{dir="rtl"} b" c\n`);
    expect(opened(`a "${one} b" c\n`).select(`"${one}`).set('rtl').saved()).toBe(`a [\\"${one}]{dir="rtl"} b\\" c\n`);
    expect(opened(`a ${one}\\] b\n`).select(`${one}]`).set('rtl').saved()).toBe(`a [${one}\\]]{dir="rtl"} b\n`);
  });

  test('a whole paragraph gets a div, not a span', () => {
    expect(opened(`${one} ${two}\n`).select(`${one} ${two}`).set('ltr').saved()).toBe(`::: {dir="ltr"}\n${one} ${two}\n:::\n`);
  });
});

describe.each(WORDS)('a direction set inside a raw block: %s', (_, one, two) => {
  test('changes the div the text is in, and keeps what else the div says', () => {
    const file = opened(`::: {.a dir='rtl' lang=he}\n${one}\n:::\n`).caret(one);
    expect(file.set('ltr').saved()).toBe(`::: {.a dir='ltr' lang=he}\n${one}\n:::\n`);
    expect(file.set('auto').saved()).toBe(`::: {.a lang=he}\n${one}\n:::\n`);
    // Braces in a value aren't an empty list.
    expect(opened(`::: {title="{}" dir=rtl}\n${one}\n:::\n`).caret(one).set('auto').saved()).toBe(`::: {title="{}"}\n${one}\n:::\n`);
  });

  test('changes the nearest one', () => {
    const file = opened(`::::: {.outer dir="rtl"}\n::: {dir="ltr"}\n${one}\n:::\n:::::\n`).caret(one);
    expect(file.set('rtl').saved()).toBe(`::::: {.outer dir="rtl"}\n::: {dir="rtl"}\n${one}\n:::\n:::::\n`);
    expect(file.set('auto').saved()).toBe(`::::: {.outer dir="rtl"}\n${one}\n:::::\n`);
  });

  test('wraps only the paragraph in a div with no direction, and Auto gives the original back', () => {
    const source = `::: {.callout-note}\r\n- x\r\n\r\n${one}\r\n\r\n${two}\r\n:::\r\n`;
    const file = opened(source).caret(two).set('ltr');
    expect(file.saved()).toBe(`::: {.callout-note}\r\n- x\r\n\r\n${one}\r\n\r\n::: {dir="ltr"}\r\n${two}\r\n:::\r\n:::\r\n`);
    expect(file.set('auto').saved()).toBe(source);
  });

  test('divides a div it shares, so that the rest stays as it was', () => {
    const source = `::: {dir='rtl'}\n${one}\n\nb\n\n${two}\n:::\n`;
    const file = opened(source).caret('b').set('ltr');
    expect(file.saved()).toBe(`::: {dir='rtl'}\n${one}\n:::\n\n::: {dir='ltr'}\nb\n:::\n\n::: {dir='rtl'}\n${two}\n:::\n`);
    expect(file.set('auto').saved()).toBe(`::: {dir='rtl'}\n${one}\n:::\n\nb\n\n::: {dir='rtl'}\n${two}\n:::\n`);
    expect(opened(source).select(one, 'b').set('auto').saved()).toBe(`${one}\n\nb\n\n::: {dir='rtl'}\n${two}\n:::\n`);
    expect(opened(source).select(one, two).set('auto').saved()).toBe(`${one}\n\nb\n\n${two}\n`);
    expect(opened(source).caret('b').set('rtl').saved()).toBe(source);
  });

  /** A selection from the start of the first word to the start of the second, and one from the end of the first to the end of the second. */
  const edges = (source: string) => {
    const place = (word: string) => opened(source).caret(word).state.selection.from;
    return [opened(source).at(place(one), place(two)), opened(source).at(place(one) + one.length, place(two) + two.length)] as const;
  };

  test('leaves alone a paragraph the selection only reaches the edge of, and Auto gives the original back', () => {
    const source = `::: {.callout-note}\n${one}\n\n${two}\n:::\n`;
    const [down, up] = edges(source);
    expect(down.set('ltr').saved()).toBe(`::: {.callout-note}\n::: {dir="ltr"}\n${one}\n:::\n\n${two}\n:::\n`);
    expect(up.set('ltr').saved()).toBe(`::: {.callout-note}\n${one}\n\n::: {dir="ltr"}\n${two}\n:::\n:::\n`);
    for (const file of [down, up]) {
      expect(directionSet(file.state)).toBe('ltr');
      expect(file.set('auto').saved()).toBe(source);
    }
  });

  test('divides a shared div where the selection only reaches the edge of the rest', () => {
    const [down, up] = edges(`::: {dir='rtl'}\n${one}\n\n${two}\n:::\n`);
    expect(down.set('ltr').saved()).toBe(`::: {dir='ltr'}\n${one}\n:::\n\n::: {dir='rtl'}\n${two}\n:::\n`);
    expect(up.set('ltr').saved()).toBe(`::: {dir='rtl'}\n${one}\n:::\n\n::: {dir='ltr'}\n${two}\n:::\n`);
  });

  test('leaves alone a div or a block the selection only reaches the edge of', () => {
    const [down] = edges(`::: {.a}\n${one}\n::: {.b}\n${two}\n:::\n:::\n`);
    const start = down.caret('::: {.b}').state.selection.from;
    const nested = `::: {.a}\n::: {dir="rtl"}\n${one}\n:::\n::: {.b}\n${two}\n:::\n:::\n`;
    expect(down.at(start - one.length - 1, start).set('rtl').saved()).toBe(nested);
    // The selection is still the same one.
    expect(down.set('rtl').saved()).toBe(nested);
    // A raw block that was edited may hold several.
    const file = opened('- x\n').select('- x').type(`${one}\n\n${two}`);
    const at = file.caret(two).state.selection.from;
    expect(file.at(at - one.length - 2, at).set('ltr').saved()).toBe(`::: {dir="ltr"}\n${one}\n:::\n\n${two}\n`);
  });

  test('changes nothing when only the space between two paragraphs is selected', () => {
    const file = opened(`::: {.a dir='rtl'}\n${one}\n\n${two}\n:::\n`);
    const at = file.caret(two).state.selection.from;
    expect(file.at(at - 2, at).refusal('ltr')).toContain('on paragraphs');
  });

  test('changes the whole div from anywhere on its first line, however often', () => {
    const open = '::: {lang=he dir=rtl}';
    const source = (line: string) => `${line}\n${one}\n\n${two}\n:::\n`;
    for (let at = 0; at <= open.length; at += 1) {
      const file = opened(source(open)).at(1 + at, 1 + at);
      expect(file.set('ltr').saved()).toBe(source('::: {lang=he dir=ltr}'));
      expect(file.set('rtl').saved()).toBe(source(open));
      expect(file.set('auto').saved()).toBe(source('::: {lang=he}'));
    }
  });

  test('says why when it cannot be done', () => {
    expect(opened(`::: {.a dir="rtl"}\n${one}\n\n${two}\n:::\n`).caret(one).refusal('ltr')).toContain('whole ::: block');
    expect(opened(`::: {dir="rtl" lang=he}\n${one} b ${two}\n:::\n`).select('b').refusal('ltr')).toContain('select whole paragraphs');
    expect(opened(`- ${one}\n`).caret(one).refusal('ltr')).toContain('on paragraphs');
  });

  test('parts what ran together without the div', () => {
    expect(opened(`- a\n::: {dir=rtl}\n${one}\n\n${two}\n:::\n- b\n`).select(one, two).set('auto').saved()).toBe(`- a\n\n${one}\n\n${two}\n\n- b\n`);
    expect(opened(`::: {.x}\n- a\n::: {dir=rtl}\n${one}\n:::\nb\n:::\n`).caret(one).set('auto').saved()).toBe(`::: {.x}\n- a\n\n${one}\n\nb\n:::\n`);
  });
});

test('works beside front matter that was only just added', () => {
  const file = opened('שלום b\n');
  const { tr } = file.state;
  addLanguage(tr, 'he');
  expect(file.apply(tr).select('b').set('rtl').saved()).toBe('---\nlang: he\n---\n\nשלום [b]{dir="rtl"}\n');
});

describe('undo', () => {
  test('takes back a direction alone, not the typing before it', () => {
    const undone = (setup: (file: ReturnType<typeof opened>) => void) => {
      const file = opened('שלום a\n\nمرحبا\n\n::: {.x}\nb\n:::\n').caret('a').type('z');
      setup(file);
      const before = file.saved();
      file.set('rtl');
      expect(file.saved()).not.toBe(before);
      expect(undo(file.state, (tr) => file.apply(tr))).toBe(true);
      expect(file.saved()).toBe(before);
    };
    undone((file) => file.select('שלום', 'b'));
    undone((file) => file.select('שלום'));
    undone((file) => file.caret('b'));
  });
});

test('writes the file that the render check then looks at in the PDF', () => {
  const plain = fixture.replace(/^::: \{dir="..."\}\n([^\n]*)\n:::$/gm, '$1').replace(/\[([^\]]*)\]\{dir="..."\}/g, '$1');
  expect(plain).not.toContain('dir=');
  const file = opened(plain).caret('Forced').set('rtl').caret('משפט').set('ltr').select('C++ (draft)').set('ltr').select('alpha', 'beta').set('rtl');
  expect(file.caret('Noted').set('rtl').saved()).toBe(fixture);
});
