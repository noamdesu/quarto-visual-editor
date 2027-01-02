/**
 * Reads the inside of a paragraph: which parts are plain text the user can edit, and which
 * are constructs shown as protected source. The parts tile the paragraph exactly.
 *
 * Follows Quarto 2, which is stricter than Pandoc: an unclosed `*`, `"`, `$` or `[` is an error there.
 */

import { directionOf, explicitDirection, firstScript, isBare, withDirection, type BlockDirection, type Direction } from './direction';
import { NOTHING, type Visual } from './visual';

export interface Part {
  /** What the editor shows: the character itself for an escape, `\n` for any line ending. */
  text: string;
  /** What the file holds. */
  source: string;
  protected: boolean;
  /** For a quotation mark that belongs to a pair, the index of the part that holds the other one. */
  pair?: number;
  /** The formatting it stands in, outermost first. */
  marks?: readonly Mark[];
  /** Whether it is one of the delimiters of a mark. Those have no text. */
  delimiter?: boolean;
}

export type MarkName = 'strong' | 'emphasis' | 'strikeout' | 'superscript' | 'subscript';
export interface Mark { name: MarkName; delimiter: string }

/** The marks each delimiter stands for. Quarto 2 refuses three stars. */
const MARK_NAMES = new Map<string, MarkName>([
  ['**', 'strong'], ['__', 'strong'], ['*', 'emphasis'], ['_', 'emphasis'], ['~~', 'strikeout'], ['^', 'superscript'], ['~', 'subscript'],
]);
/** Real text is never nested this deep. */
const DEEPEST_MARK = 8;

const WORD = String.raw`[\p{L}\p{M}\p{N}]`;
const wordAtEnd = new RegExp(`${WORD}$`, 'u');
const wordAtStart = new RegExp(`^${WORD}`, 'u');
export const endsInWord = (text: string) => wordAtEnd.test(text);
export const startsWithWord = (text: string) => wordAtStart.test(text);
/** After these an `@` is part of an address. After niqqud or a haraka, Quarto 2 starts a citation there. */
const addressAtEnd = /[\p{L}\p{N}]$/u;
export const continuesAddress = (text: string) => addressAtEnd.test(text);
const isSpace = (character: string | undefined) => character === undefined || /\s/.test(character);

const PIECE = new RegExp(String.raw`${WORD}+|-{2,}|\.{3,}|\r\n|[^]`, 'gu');
/** Splits plain text into words, line endings, runs that Quarto turns into dashes or ellipses, and single other characters. */
export const pieces = (text: string): string[] => text.match(PIECE) ?? [];

/** Constructs that nothing inside them can end early. Tried in order where one may start. */
const OPAQUE = [
  /\\(?:\r\n|\n|\r)| {2,}(?:\r\n|\n|\r)/y, // hard line breaks
  /\\ |\\[a-z]+(?:\{[^{}]*\})+/iy,
  /\{\{<[^]*?>\}\}/y,
  /<!--[^]*?-->/y,
  /<[a-z][a-z0-9+.-]*:[^\s<>]*>|<[^\s<>@]+@[^\s<>]+>/iy,
  /<[a-z/!?][^>]*>|<[%#][^\s>]*>/iy,
  /&(?:#\d+|#x[\da-f]+|[a-z][a-z\d]*);/iy,
  /\$\$[^$]+\$\$/y,
  /\$(?=[^\s$])(?:\\[^]|[^\\$])*(?<!\s)\$/y,
];
/** Whether a construct is code, math, a tag or a shortcode, which run left to right whatever they hold. */
export const isCode = (construct: string) => /^(?:[`$\\&{]|<(?!!--))/.test(construct);
/** Whether a construct is a citation, which has a direction of its own: `@key`, or a bracket with one inside and nothing after it. */
export function isCitation(construct: string): boolean {
  if (!construct.startsWith('[')) return /^-?@/.test(construct);
  const inner = bracketed(construct);
  return inner.length === construct.length - 2 && readInline(inner).some((part) => part.protected && /^-?@/.test(part.source));
}
export const isNote = (construct: string) => /^(?:\^\[|\[\^[^[\]]*\]$)/.test(construct);

/** What stands between the first `[` of a construct and the `]` that closes it. */
function bracketed(construct: string): string {
  const rest = construct.slice(construct.indexOf('[') + 1);
  let length = 0;
  for (const part of readInline(rest)) {
    if (part.source === ']') break;
    length += part.source.length;
  }
  return rest.slice(0, length);
}

/** The direction a construct has of its own, or null for one that runs the way the text around it does. */
export function constructDirection(construct: string): Direction | 'auto' | null {
  if (isCode(construct)) return 'ltr';
  if (isCitation(construct)) return 'auto';
  if (construct.startsWith('^[')) {
    const script = firstScript(prose(construct.slice(2, -1)));
    return script ? directionOf(script) : 'auto';
  }
  return explicitDirection(/\{[^{}]*\}$/.exec(construct)?.[0] ?? '');
}

/**
 * Changes the direction written on a construct, or adds one to a span that has other attributes. Undefined when there is nothing
 * to change. A span left with no attributes is `bare`: its source is then only what stood in its brackets.
 */
export function redirected(construct: string, direction: BlockDirection): { source: string; bare: boolean } | undefined {
  const attributes = /\{[^{}]*\}$/.exec(construct)?.[0];
  if (!attributes || isCode(construct) || isNote(construct)) return undefined;
  const inner = construct.startsWith('[') ? bracketed(construct) : '';
  const span = construct.startsWith('[') && inner.length + 2 + attributes.length === construct.length;
  if (!explicitDirection(attributes) && (!span || direction === 'auto')) return undefined;
  const changed = withDirection(attributes, direction);
  if (!isBare(changed)) return { source: construct.slice(0, -attributes.length) + changed, bare: false };
  return span ? { source: inner, bare: true } : { source: construct.slice(0, -attributes.length), bare: false };
}
export const undirected = (construct: string) => redirected(construct, 'auto');

/** Whether a construct is a hard line break. */
export const isHardBreakSource = (construct: string): boolean => /^(?:\\| {2,})[\r\n]+$/.test(construct);

/** A construct as it can stand in a heading, which ends with its line. */
export const oneLine = (construct: string): string =>
  construct.replace(/(\\*)[ \t]*(?:\r\n|\n|\r)[ \t]*/g, (_, slashes: string) => `${slashes.length % 2 ? slashes.slice(1) : slashes} `);

const blank = (text: string) => text.replace(/\S/g, ' ');

/**
 * The text as a reader sees it, with everything else turned to spaces: marks, code, math, citations, notes, addresses
 * and attributes. Every character that stays keeps its place.
 */
export function prose(source: string, depth = 0): string {
  return readInline(source).map((part) => (part.protected ? proseOf(part.source, depth) : part.source)).join('');
}

function proseOf(construct: string, depth: number): string {
  // An address in angle brackets is shown as it is.
  if (/^<[^\s<>/!?:@]+[:@][^\s<>]*>$/.test(construct)) return construct;
  // Real text is never nested this deep.
  if (depth > 8 || isCode(construct) || construct.startsWith('<!--') || isNote(construct) || isCitation(construct)) return blank(construct);
  const marks = /^(?:\*{1,3}|_{1,3}|~~?|\^)/.exec(construct)?.[0].length;
  if (marks) return ' '.repeat(marks) + prose(construct.slice(marks, -marks), depth + 1) + ' '.repeat(marks);
  if (!/^!?\[/.test(construct)) return blank(construct);
  const from = construct.indexOf('[') + 1;
  const inner = bracketed(construct);
  return ' '.repeat(from) + prose(inner, depth + 1) + blank(construct.slice(from + inner.length));
}
const ESCAPE = /\\[!-/:-@[-`{-~]/y;
const ATTRIBUTES = /\{[^{}]*\}/y;
const TARGET = /\((?:\\[^]|[^()\\]|\([^()]*\))*\)/y;
const CITATION = new RegExp(
  String.raw`-?@(?:\{[^{}\s]+\}|[\p{L}\p{N}_](?:[\p{L}\p{M}\p{N}_]|[:.#$%&+?<>~/-](?=[\p{L}\p{N}_]))*)`, 'uy');
/** Quarto 2 counts these as part of a word, so `-_a_` and `b,_a_` are plain text. `*a*` and `__a__` aren't affected. */
export const PLAIN_UNDERSCORE = new RegExp(String.raw`(?:-|${WORD}[,;.!?@]|[\u200e\u200f])$`, 'u');
const SCRIPT = /([~^])(?!\1)(?:\\[^]|(?!\1)[^\s\\])+\1/y;

/** The parts of a paragraph. `visual` says whether formatted text is opened up, or is one protected construct. */
export function readInline(source: string, visual: Visual = NOTHING): Part[] {
  const parts = partsOf(source, visual.has('marks') ? [] : undefined);
  pairQuotes(parts);
  return parts;
}

/** The mark that a construct is, if it is one. */
function markOf(construct: string): Mark | undefined {
  const delimiter = /^(?:(\*+|_+|~+)|\^(?!\[))/.exec(construct)?.[0] ?? '';
  const name = MARK_NAMES.get(delimiter);
  // A mark that touches another with the same character is read in more than one way.
  const inner = construct.slice(delimiter.length, -delimiter.length).replace(/\\[^]/g, '  ');
  return name && !inner.endsWith(delimiter[0]!) ? { name, delimiter } : undefined;
}

/** `around` holds the marks that `source` stands in, if those are opened up. */
function partsOf(source: string, around?: readonly Mark[]): Part[] {
  const match = (pattern: RegExp, at: number) => {
    pattern.lastIndex = at;
    return pattern.exec(source)?.[0].length ?? 0;
  };
  const before = (at: number) => source.slice(Math.max(0, at - 2), at);
  const after = (at: number) => source.slice(at, at + 2);

  // First pass: where each opaque construct, escape and bracket ends, so later searches can step over them.
  const opaque = new Map<number, number>();
  const escapes = new Set<number>();
  const brackets = new Map<number, number>();
  const open: number[] = [];
  const unclosedCode = new Set<number>();
  const codeEnd = (at: number) => {
    const ticks = match(/`+/y, at);
    if (!ticks || unclosedCode.has(ticks)) return 0;
    for (const { 0: run, index } of source.slice(at + ticks).matchAll(/`+/g)) {
      if (run.length !== ticks) continue;
      const end = at + ticks + index + ticks;
      return end + match(ATTRIBUTES, end);
    }
    unclosedCode.add(ticks);
    return 0;
  };
  // Without a `>` ahead no tag or comment can close, and looking for one from every `<` takes long.
  const lastClose = source.lastIndexOf('>');
  for (let at = 0; at < source.length;) {
    if (match(ESCAPE, at)) {
      escapes.add(at);
      at += 2;
      continue;
    }
    let end = codeEnd(at);
    for (const pattern of OPAQUE) {
      if (end || (source[at] === '<' && at > lastClose)) break;
      const length = match(pattern, at);
      if (length) end = at + length;
    }
    if (end) {
      opaque.set(at, end);
      at = end;
      continue;
    }
    if (source[at] === '`') at += match(/`+/y, at) - 1;
    else if (source[at] === '[') open.push(at);
    else if (source[at] === ']' && open.length) brackets.set(open.pop()!, at + 1);
    at += 1;
  }

  /** The end of a link, image, note, span or bracketed citation whose `[` is at `at`. */
  const bracketEnd = (at: number) => {
    let end = brackets.get(at);
    if (end === undefined) return 0;
    end += match(TARGET, end) || (brackets.get(end) ?? end) - end;
    return end + match(ATTRIBUTES, end);
  };

  const unclosed = new Set<string>();
  /** The end of `*text*`, `__text__`, `~~text~~` and the like. */
  function emphasisEnd(at: number): number {
    const mark = source[at]!;
    if (mark !== '*' && mark !== '_' && mark !== '~') return 0;
    let length = 1;
    while (source[at + length] === mark) length += 1;
    const delimiter = mark.repeat(length);
    if (length > 3 || (mark === '~' && length !== 2) || unclosed.has(delimiter)) return 0;
    if (isSpace(source[at + length]) || (mark === '_' && endsInWord(before(at)))) return 0;
    if (delimiter === '_' && PLAIN_UNDERSCORE.test(source.slice(Math.max(0, at - 3), at))) return 0;
    for (let i = at + length; i < source.length;) {
      const skip = escapes.has(i) ? i + 2 : opaque.get(i) ?? (source[i] === '[' ? bracketEnd(i) : 0);
      if (skip) {
        i = skip;
        continue;
      }
      let run = 0;
      while (source[i + run] === mark) run += 1;
      const closes = (run === length || run >= 3) && !isSpace(source[i - 1])
        && !(mark === '_' && startsWithWord(after(i + run)));
      if (closes) return i + Math.min(run, length);
      i += run || 1;
    }
    unclosed.add(delimiter);
    return 0;
  }

  function protectedEnd(at: number): number {
    const known = opaque.get(at);
    if (known) return known;
    const character = source[at];
    if (character === '[') return bracketEnd(at);
    if ((character === '!' || character === '^') && source[at + 1] === '[') return bracketEnd(at + 1);
    if ((character === '@' || character === '-') && !continuesAddress(before(at))) {
      const key = match(CITATION, at);
      if (!key) return 0;
      const end = at + key;
      const locator = source[end] === ' ' ? end + 1 : end;
      return brackets.get(locator) ?? end;
    }
    const script = match(SCRIPT, at);
    return script ? at + script : emphasisEnd(at);
  }

  // Second pass: the parts themselves.
  const parts: Part[] = [];
  let plain = 0;
  const flush = (to: number) => {
    for (const piece of pieces(source.slice(plain, to))) {
      parts.push({ text: /^[\r\n]/.test(piece) ? '\n' : piece, source: piece, protected: false });
    }
  };
  for (let at = 0; at < source.length;) {
    const end = escapes.has(at) ? at + 2 : protectedEnd(at);
    if (!end) {
      // Later marks of a run that opened nothing can't open anything either.
      const mark = source[at]!;
      do at += 1; while ('*_~`'.includes(mark) && source[at] === mark);
      continue;
    }
    flush(at);
    const piece = source.slice(at, end);
    parts.push(escapes.has(at) ? { text: piece[1]!, source: piece, protected: false } : { text: piece, source: piece, protected: true });
    at = plain = end;
  }
  flush(source.length);
  const whole = regroup(parts);
  return around ? whole.flatMap((part, i) => opened(part, around, whole[i - 1], whole[i + 1])) : whole;
}

/** The delimiters and the inside of formatted text. Anything else stays as it is. */
function opened(part: Part, around: readonly Mark[], previous?: Part, next?: Part): Part[] {
  const found = part.protected && around.length < DEEPEST_MARK ? markOf(part.source) : undefined;
  const touches = previous?.source.replace(/^\\[^]$/, '').at(-1) === found?.delimiter[0] || next?.source[0] === found?.delimiter[0];
  const mark = touches ? undefined : found;
  if (!mark || around.some(({ name }) => name === mark.name)) return [around.length ? { ...part, marks: around } : part];
  const { length } = mark.delimiter;
  const delimiter = { text: '', source: mark.delimiter, protected: true, delimiter: true };
  return [{ ...delimiter }, ...partsOf(part.source.slice(length, -length), [...around, mark]), { ...delimiter }];
}

/** Joins what reads as one piece on the screen though the file has an escape inside it, such as `-\-`. */
function regroup(parts: Part[]): Part[] {
  const whole: Part[] = [];
  for (let i = 0; i < parts.length;) {
    if (parts[i]!.protected) {
      whole.push(parts[i]!);
      i += 1;
      continue;
    }
    let end = i;
    while (end < parts.length && !parts[end]!.protected) end += 1;
    for (const text of pieces(parts.slice(i, end).map((part) => part.text).join(''))) {
      let source = '';
      for (let length = 0; length < text.length; i += 1) {
        length += parts[i]!.text.length;
        source += parts[i]!.source;
      }
      whole.push({ text, source, protected: false });
    }
  }
  return whole;
}

/** Whether a quotation mark between these neighbours can open, and can close, a quotation. */
export function quoteRole(mark: string, previous: string, next: string): { opens: boolean; closes: boolean } {
  const inWord = mark === "'" && endsInWord(previous) && startsWithWord(next);
  return {
    opens: !inWord && !isSpace(next[0]) && !(mark === "'" && endsInWord(previous)),
    closes: !inWord && !isSpace(previous.at(-1)) && !(mark === "'" && startsWithWord(next)),
  };
}

function pairQuotes(parts: Part[]): void {
  const open = new Map<string, number>();
  parts.forEach((part, i) => {
    if (part.source !== '"' && part.source !== "'") return;
    const { opens, closes } = quoteRole(part.source, parts[i - 1]?.source ?? '', parts[i + 1]?.source ?? '');
    const opener = open.get(part.source);
    if (closes && opener !== undefined) {
      part.pair = opener;
      parts[opener]!.pair = i;
      open.delete(part.source);
    } else if (opens) open.set(part.source, i);
  });
}
