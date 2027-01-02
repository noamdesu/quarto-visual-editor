/** Finds the blocks of a document by their first and last lines. */

import { explicitDirection, type Direction } from './direction';
import { headingIn, type Heading } from './heading';
import { readInline } from './inline';
import type { Inside } from './inside';
import { NOTHING, type Visual } from './visual';

/**
 * `quote`, `list` and `item` hold other blocks. The rest but `paragraph` and `heading` are raw blocks: shown and edited as they are written.
 * `source` is anything not edited visually yet.
 */
export type BlockKind = 'metadata' | 'code' | 'paragraph' | 'heading' | 'source' | 'quote' | 'list' | 'item';

/** Whether a block holds text that is edited as such. */
export const isTextKind = (kind: string | undefined): boolean => kind === 'paragraph' || kind === 'heading';

/** Offsets into the whole text. The line ending after a block isn't part of it. */
export interface Block {
  kind: BlockKind;
  from: number;
  to: number;
  unclosed?: Unclosed;
  /** For a paragraph alone in a div that only sets its direction: that direction, and where the paragraph itself is. */
  wrapped?: Wrapped;
  /** For a heading: its level, its attributes, and where its text is. */
  heading?: Heading;
  /** What a quote or a list item holds. */
  inside?: Inside;
  /** The items of a list. */
  items?: readonly Block[];
}
export interface Wrapped { direction: Direction; from: number; to: number }

/** What was opened and never closed, so that the block runs on or was read as something else. */
export type Unclosed = 'metadata' | 'code' | 'div';

/** What a raw block shows for its source: every line ending as `\n`. Saving puts the original ones back. */
export const shownSource = (source: string): string => source.replace(/\r\n?/g, '\n');

export interface Line { text: string; from: number; to: number }

function splitLines(source: string): Line[] {
  const lines: Line[] = [];
  // A byte order mark belongs to the file, not to its first line.
  const pattern = /([^\r\n]*)(\r\n|\n|\r|$)/g;
  pattern.lastIndex = source.startsWith('\ufeff') ? 1 : 0;
  while (pattern.lastIndex < source.length) {
    const from = pattern.lastIndex;
    const text = pattern.exec(source)![1]!;
    lines.push({ text, from, to: from + text.length });
  }
  return lines;
}

export const BLANK = /^[ \t]*$/;
// No two alternatives may match the same text: a long line would take exponential time.
const LIST_MARKER = String.raw`(?:[-*+]|\(?(?:\d+|[A-Za-z]|[ivxlcdmIVXLCDM]{2,}|#|@[\w-]*)[.)])`;
/** What a line may start with inside a list item or a quote. */
const NESTING = String.raw`(?:[ \t>]|${LIST_MARKER}(?=[ \t]))*`;
const CODE_OPEN = new RegExp(String.raw`^(${NESTING})(\x60{3,}(?=[^\x60]*$)|~{3,})`);
const DIV_OPEN = /^ {0,3}:{3,}[ \t]*[^\s:]/;
export const DIV_CLOSE = /^ {0,3}:{3,}[ \t]*$/;
const ONLY_DIRECTION = /^:{3,}[ \t]*\{[ \t]*dir[ \t]*=[ \t]*(["']?)(?:rtl|ltr)\1[ \t]*\}[ \t]*$/;
/** Constructs whose content is not Markdown and may hold blank lines, with what ends each. */
const VERBATIM_OPEN = /^ {0,3}(?:<(script|style|pre|textarea)\b|\\begin\{([^}]+)\})/i;
/** The line of dashes that sets a table's columns, or that frames a multiline table. */
const TABLE_COLUMNS = /^ {0,3}-{2,}(?: +-{2,})+ *$/;
const TABLE_FRAME = /^ {0,3}-{2,}(?: +-{2,})* *$/;
/** The line below the head of a pipe table. Quarto 2 takes every line after it for a row, up to a blank one. */
const TABLE_DIVIDER = /^(?=.*\|)[ \t|:-]*-[ \t|:-]*$/;
/** A first line that starts, or may start, something other than a plain paragraph. */
const NOT_PARAGRAPH = new RegExp(
  String.raw`^(?:[ \t>|<:]|#{1,6}(?:[ \t]|$)|${LIST_MARKER}(?:[ \t]|$)|\$\$|!\[|\{\{<|\[(?:\\.|[^\\[\]])+\]:|\\begin\{)`);
/** Rules, setext underlines and table borders. */
const RULED = /^[-=|+:*_ \t]{2,}$/;
const DEFINITION = /^ {0,3}[:~][ \t]/;

/** A line that ends the paragraph above it in Quarto 2, with no blank line between them. */
const INTERRUPTS = /^[ \t]*(?:#|>|:{3}|[-+*](?:[ \t]|$)|1[.)][ \t]|---|~~~)/;

/** Whether a line of plain text would be read as something else. `first` is for a paragraph's first line. */
export const opensBlock = (line: string, first: boolean): boolean =>
  (first ? NOT_PARAGRAPH : INTERRUPTS).test(line) || CODE_OPEN.test(line) || DIV_OPEN.test(line)
  || RULED.test(line) || DEFINITION.test(line);

/** A line that shows an opening `---` was meant for front matter. Quarto 2 reads other text there as a rule and a paragraph. */
const YAML_KEY = /^[^\s:#][^\s:]*:(?:[ \t]|$)/;
/** A first line that makes the indented lines after it its own: a list item or a footnote. */
const ITEM = new RegExp(String.raw`^(?:${LIST_MARKER}(?:[ \t]|$)|\[\^[^\]]+\]:)`);

/** How a quote's line starts, and how a list item does in Quarto 2. With more blanks or a tab after the marker, it reads some otherwise. */
const QUOTED = /^ {0,3}> ?/;
const ITEM_START = /^( {0,3})(?:[-*+]|\d{1,9}([.)]))(?: {1,4}(?=[^ \t])| *$)/;
const isRule = (line: string) => RULED.test(line) && /\S[ \t]*\S/.test(line);
/** The end of a list's marker, which tells it from another list, or undefined where no item starts. */
const markerOf = (line: string): string | undefined => {
  const found = isRule(line) ? null : ITEM_START.exec(line);
  return found ? found[2] ?? line.charAt(found[1]!.length) : undefined;
};
/** An item that ends a paragraph above it. An empty one is left in doubt. */
const ITEM_INTERRUPTS = /^ {0,3}(?:[-*+]|1[.)]) {1,4}[^ \t]/;
/** What ends a quote or a list on a line that has no prefix. */
const ENDS_BLOCK = /^(?:#{1,6}[ \t]|>|`{3}|~{3}|:{3})/;
/** Real text is never nested this deep. A limit keeps the time it takes to read in proportion to the length. */
const DEEPEST_BLOCK = 16;

/** Where a text stands when it is the inside of a block. */
interface Within { lazy: readonly boolean[]; depth: number }

/** Finds where the construct that opens on a line ends. */
function constructs(source: string, within?: Within) {
  const lines = splitLines(source);
  const text = (i: number) => lines[i]!.text;
  const blank = (i: number) => i >= lines.length || BLANK.test(text(i));
  const find = (from: number, test: (line: string) => boolean) => {
    for (let i = from; i < lines.length; i += 1) if (test(text(i))) return i;
    return -1;
  };
  /** What wasn't found from some line on isn't there from a later one either. Looking again each time would take long. */
  const missing = new Set<string>();
  const findEnd = (from: number, end: string, test: (line: string) => boolean) => {
    const found = missing.has(end) ? -1 : find(from, test);
    if (found === -1) missing.add(end);
    return found;
  };

  /** What was last found to have no end. */
  const found: { unclosed?: Unclosed | undefined } = {};

  /** The last line of the list item or footnote that holds line `i`, or -1. */
  function itemEnd(i: number): number {
    let start = i;
    while (start > 0 && !ITEM.test(text(start)) && (/^[ \t]/.test(text(start)) || blank(start) || !blank(start - 1))) start -= 1;
    if (!ITEM.test(text(start))) return -1;
    let end = i;
    for (let at = i + 1; at < lines.length; at += 1) {
      if (blank(at)) continue;
      if (blank(at - 1) && !/^[ \t]/.test(text(at))) break;
      end = at;
    }
    return end;
  }

  /** Where a construct with no closing fence ends: with the item it is in, or else with the file. */
  function openEnd(i: number, what: Unclosed): number {
    const item = itemEnd(i);
    if (item !== -1) return item;
    found.unclosed ??= what;
    return lines.length - 1;
  }

  // Each of these returns the last line of the construct that opens on line `i`, or -1.

  function codeEnd(i: number): number {
    const [, prefix, fence] = CODE_OPEN.exec(text(i)) ?? [];
    if (prefix === undefined || fence === undefined) return -1;
    const nested = !/^ {0,3}$/.test(prefix);
    const close = new RegExp(`^${nested ? '[ \\t>]*' : ' {0,3}'}${fence[0]}{${fence.length},}[ \\t]*$`);
    const end = findEnd(i + 1, close.source, (line) => close.test(line));
    // Inside a quote, a fence with no end is too doubtful to claim the rest of the file.
    return end !== -1 || prefix.includes('>') ? end : openEnd(i, 'code');
  }

  /** A comment may open anywhere in a line. This is only for one that runs past its own line. */
  function commentEnd(i: number): number {
    const open = (line: string) => line.lastIndexOf('<!--') > line.lastIndexOf('-->');
    if (!open(text(i))) return -1;
    return findEnd(i + 1, '-->', (line) => line.includes('-->') && !open(line));
  }

  function divEnd(i: number): number {
    if (!DIV_OPEN.test(text(i))) return -1;
    let depth = 0;
    for (let at = i; at < lines.length; at += 1) {
      const skip = Math.max(codeEnd(at), commentEnd(at), verbatimEnd(at));
      if (DIV_OPEN.test(text(at))) depth += 1;
      else if (DIV_CLOSE.test(text(at)) && (depth -= 1) === 0) return at;
      if (skip !== -1) at = skip;
    }
    return openEnd(i, 'div');
  }

  function verbatimEnd(i: number): number {
    const [, tag, environment] = VERBATIM_OPEN.exec(text(i)) ?? [];
    if (tag) return findEnd(i, tag.toLowerCase(), (line) => line.toLowerCase().includes(`</${tag.toLowerCase()}`));
    if (environment) return findEnd(i, `\\end{${environment}}`, (line) => line.includes(`\\end{${environment}}`));
    return -1;
  }

  /** A table framed by lines of dashes, whose rows may be separated by blank lines. */
  function tableEnd(i: number): number {
    if (!TABLE_FRAME.test(text(i)) || blank(i + 1)) return -1;
    let columns = i;
    while (!blank(columns) && !TABLE_COLUMNS.test(text(columns))) columns += 1;
    if (blank(columns)) return -1;
    for (let at = columns + 1; at < lines.length; at += 1) {
      if (TABLE_FRAME.test(text(at)) && blank(at + 1)) return at;
    }
    return -1;
  }

  /** The block that starts on line `i`, if it has a definite end of its own. */
  function delimited(i: number): [BlockKind, number] | undefined {
    if (i === 0 && !within && /^---[ \t]*$/.test(text(0)) && !blank(1)) {
      const end = find(1, (line) => /^(?:---|\.\.\.)[ \t]*$/.test(line));
      if (end !== -1) return ['metadata', end];
      const key = find(1, (line) => !line.startsWith('#'));
      if (key !== -1 && YAML_KEY.test(text(key))) found.unclosed = 'metadata';
    }
    const code = codeEnd(i);
    if (code !== -1) return [/^[`~]/.test(text(i)) ? 'code' : 'source', code];
    const end = Math.max(divEnd(i), verbatimEnd(i), tableEnd(i));
    return end === -1 ? undefined : ['source', end];
  }

  return { lines, text, blank, codeEnd, commentEnd, verbatimEnd, delimited, found };
}

/** Finds the blocks in order. Whatever lies between two of them is blank. `visual` says which of them are opened up. */
export function scan(source: string, visual: Visual = NOTHING, within?: Within): Block[] {
  const { lines, text, blank, codeEnd, commentEnd, delimited, found: state } = constructs(source, within);
  const blocks: Block[] = [];
  const wrapped = (first: number, last: number): Wrapped | undefined => {
    if (!ONLY_DIRECTION.test(text(first)) || last < first + 2) return undefined;
    const { from } = lines[first + 1]!;
    const [only, ...rest] = scan(source.slice(from, lines[last - 1]!.to));
    if (only?.kind !== 'paragraph' || only.wrapped || rest.length) return undefined;
    return { direction: explicitDirection(text(first))!, from: from + only.from, to: from + only.to };
  };
  const add = (kind: BlockKind, first: number, last: number, unclosed?: Unclosed) =>
    blocks.push({ kind, from: lines[first]!.from, to: lines[last]!.to, ...(unclosed && { unclosed }) });

  /** Up to here, a block that holds others was looked for and its structure was in doubt. It stays a raw block. */
  let doubtful = -1;
  const depth = (within?.depth ?? 0) + 1;
  const mayGoOn = (i: number) => !blank(i - 1) && (!within || within.lazy[i] === true);

  /** Reads the lines of a block without their prefixes. Undefined when it isn't certain that they all belong to it. */
  function read(first: number, prefixes: string[], lazy: boolean[]): Inside | undefined {
    const last = first + prefixes.length - 1;
    const starts: number[] = [];
    let inner = '';
    for (let i = first; i <= last; i += 1) {
      if (commentEnd(i) > last) return undefined;
      starts.push(inner.length);
      inner += text(i).slice(prefixes[i - first]!.length) + (i < last ? source.slice(lines[i]!.to, lines[i + 1]!.from) : '');
    }
    const blocks = scan(inner, visual, { lazy, depth });
    if (blocks.some(({ unclosed }) => unclosed)) return undefined;
    // Only a paragraph goes on without the prefix. A block that holds others has looked into it already.
    let at = 0;
    const certain = starts.every((start, i) => {
      if (!lazy[i]) return true;
      while (blocks[at] && blocks[at]!.to < start) at += 1;
      const block = blocks[at];
      if (!block || block.from >= start || block.wrapped) return false;
      // One that is set in, but not far enough, is only certain right below the text it belongs to.
      return block.kind === 'paragraph' || (!prefixes[i] && (block.kind === 'quote' || block.kind === 'list'));
    });
    return certain ? { source: inner, prefixes, lazy, blocks } : undefined;
  }

  /** What a line with no prefix does to the block above it. Undefined when that is in doubt. */
  function unprefixed(i: number): 'ends' | 'goes on' | undefined {
    const line = text(i);
    if (ENDS_BLOCK.test(line) || (/^\S/.test(line) && markerOf(line))) return 'ends';
    return mayGoOn(i) && !opensBlock(line.trimStart(), true) ? 'goes on' : undefined;
  }

  function quote(first: number): Block | undefined {
    const prefixes: string[] = [];
    const lazy: boolean[] = [];
    let i = first;
    for (; !blank(i); i += 1) {
      const prefix = QUOTED.exec(text(i))?.[0];
      // Below an empty line of the quote, Quarto 2 takes some of these lines in.
      const isOpen = i > first && /^[ \t>]*$/.test(text(i - 1));
      const does = prefix !== undefined ? 'goes on' : isOpen ? undefined : unprefixed(i);
      if (does === 'ends') break;
      if (!does) {
        doubtful = i;
        return undefined;
      }
      prefixes.push(prefix ?? '');
      lazy.push(prefix === undefined);
    }
    doubtful = i - 1;
    const inside = read(first, prefixes, lazy);
    return inside && { kind: 'quote', from: lines[first]!.from, to: lines[i - 1]!.to, inside };
  }

  function list(first: number): Block | undefined {
    const marker = markerOf(text(first));
    const items: Block[] = [];
    let i = first;
    while (i < lines.length && markerOf(text(i)) === marker) {
      const start = i;
      const own = ITEM_START.exec(text(i))![0];
      const empty = own.length === text(i).length;
      const prefixes = [own];
      const lazy = [false];
      let last = i;
      for (i += 1; i < lines.length; i += 1) {
        const line = text(i);
        const indent = /^ */.exec(line)![0].length;
        let goesOn = false;
        if (blank(i)) {
          prefixes.push(line.slice(0, own.length));
          lazy.push(false);
          continue;
        }
        if (indent < own.length) {
          const isNext = markerOf(line) === marker;
          // Right below text, Quarto 2 takes a number that is set in for more text.
          const isText = isNext && /\d/.test(own) && !blank(i - 1) && indent !== /^ */.exec(own)![0].length;
          if ((isNext && !isText) || blank(i - 1)) break;
          const does = isText ? undefined : unprefixed(i);
          if (does === 'ends') break;
          goesOn = does === 'goes on';
        }
        doubtful = i;
        if (line[indent] === '\t' || empty || (indent < own.length && !goesOn)) return undefined;
        prefixes.push(line.slice(0, Math.min(indent, own.length)));
        lazy.push(goesOn);
        last = i;
      }
      doubtful = Math.max(doubtful, last);
      const count = last - start + 1;
      const inside = read(start, prefixes.slice(0, count), lazy.slice(0, count));
      if (!inside) return undefined;
      items.push({ kind: 'item', from: lines[start]!.from, to: lines[last]!.to, inside });
    }
    return { kind: 'list', from: lines[first]!.from, to: items.at(-1)!.to, items };
  }

  /** The block that holds others and starts on line `i`, if there is one that is shown as such. */
  function holder(i: number): Block | undefined {
    if (i <= doubtful || depth > DEEPEST_BLOCK) return undefined;
    // Inside another block, Quarto 2 joins two quotes with a blank line between them.
    if (visual.has('quote') && QUOTED.test(text(i))) return within && blocks.at(-1)?.kind === 'quote' ? undefined : quote(i);
    return visual.has('list') && markerOf(text(i)) ? list(i) : undefined;
  }
  /** The lines without a blank one between them that were looked into last, and which of them start inside a construct. */
  let stretch = { last: -1, inside: new Set<number>() };
  /** Whether line `i` starts inside code, math or the like that opened on a line from `first` on. */
  function isInside(first: number, i: number): boolean {
    if (i > stretch.last) {
      let last = i;
      while (!blank(last + 1) && !CODE_OPEN.test(text(last + 1))) last += 1;
      stretch = { last, inside: new Set() };
      let at = lines[first]!.from;
      let line = first;
      for (const part of readInline(source.slice(at, lines[last]!.to))) {
        const end = at + part.source.length;
        for (; line <= last && lines[line]!.from < end; line += 1) if (part.protected && lines[line]!.from > at) stretch.inside.add(line);
        at = end;
      }
    }
    return stretch.inside.has(i);
  }
  /**
   * The heading on line `i`, if there is one that is shown as such. Quarto 2 wants no blank line around it. `first` is where
   * the paragraph above it starts, or `i`. What starts in the heading has to end there.
   */
  const headingOn = (i: number, first = i): Heading | undefined => {
    if (!visual.has('heading')) return undefined;
    const { from } = lines[i]!;
    const indent = /^ {0,3}(?=#)/.exec(text(i))?.[0].length;
    if (indent === undefined || commentEnd(i) !== -1) return undefined;
    // Below a list, one that is set in may belong to an item.
    const above = first < i ? (opensBlock(text(first), true) ? 'source' : 'paragraph') : blocks.at(-1)?.kind;
    if (indent && above && !isTextKind(above) && above !== 'metadata') return undefined;
    const found = headingIn(text(i).slice(indent));
    if (!found || isInside(first, i) || (!blank(i + 1) && isInside(first, i + 1))) return undefined;
    return { ...found, from: from + indent + found.from, to: from + indent + found.to };
  };
  /** Whether one may start right below a paragraph. */
  const interrupts = (i: number) => i > doubtful && i < lines.length && depth <= DEEPEST_BLOCK
    && ((visual.has('quote') && QUOTED.test(text(i))) || (visual.has('list') && ITEM_INTERRUPTS.test(text(i)) && !isRule(text(i))));

  for (let i = 0; i < lines.length; i += 1) {
    if (blank(i)) continue;
    const held = holder(i);
    if (held) {
      blocks.push(held);
      while (i + 1 < lines.length && lines[i + 1]!.from < held.to) i += 1;
      continue;
    }
    const heading = headingOn(i);
    if (heading) {
      blocks.push({ kind: 'heading', from: lines[i]!.from, to: lines[i]!.to, heading });
      continue;
    }
    state.unclosed = undefined;
    const found = delimited(i);
    const { unclosed } = state;
    if (found) {
      const inside = unclosed ? undefined : wrapped(i, found[1]);
      if (inside) blocks.push({ kind: 'paragraph', from: lines[i]!.from, to: lines[found[1]]!.to, wrapped: inside });
      else add(found[0], i, found[1], unclosed);
      i = found[1];
      continue;
    }
    const first = i;
    let commented = false;
    let inTable = false;
    for (;;) {
      inTable ||= TABLE_DIVIDER.test(text(i));
      const comment = commentEnd(i);
      if (comment !== -1) {
        commented = true;
        i = comment;
      }
      if (blank(i + 1) || codeEnd(i + 1) !== -1 || DIV_OPEN.test(text(i + 1)) || interrupts(i + 1)) break;
      if (unclosed !== 'metadata' && !inTable && headingOn(i + 1, first)) break;
      i += 1;
    }
    const run = lines.slice(first, i + 1).map((line) => line.text);
    // Inside another block, a paragraph may be set in further than it has to be.
    const indent = within ? /^ {0,3}(?=\S)/.exec(run[0]!)?.[0].length ?? 0 : 0;
    run[0] = run[0]!.slice(indent);
    const plain = !commented && !run.some((line, at) => opensBlock(line, at === 0));
    add(plain ? 'paragraph' : 'source', first, i, unclosed);
    if (plain) blocks.at(-1)!.from += indent;
  }
  return blocks;
}

/** A line of a raw block that isn't code, and what its markup says about its direction. */
export interface ProseLine extends Line {
  /** The explicit direction of the nearest div around it that has one. */
  container: Direction | null;
  /** Whether it opens or closes a div. */
  fence: boolean;
  heading: boolean;
  /** How much of it is quote and list markers, and a task's box. */
  marker: number;
}

/** `[x]` after a list marker is a box to tick, not text. */
const PROSE_LINE = new RegExp(String.raw`^(${NESTING}(?:(?<=[-+*.)][ \t]+)\[[ xX]\](?=[ \t]))?)(?:(:{3,})[ \t]*([^\s:].*)?|(#{1,6}[ \t])|)`);

/** Parts the lines of a raw block that hold code, raw Typst or LaTeX from the rest. */
export function splitCode(source: string): { prose: ProseLine[]; code: Line[] } {
  const { lines, text, codeEnd, commentEnd, verbatimEnd } = constructs(source);
  const prose: ProseLine[] = [];
  const code: Line[] = [];
  /** The direction in each div that is open. */
  const divs: (Direction | null)[] = [];
  const read = (line: Line): ProseLine => {
    const [, nesting, fence, attributes, heading] = PROSE_LINE.exec(line.text)!;
    const container = divs.at(-1) ?? null;
    if (fence && attributes) divs.push(explicitDirection(attributes) ?? container);
    else if (fence) divs.pop();
    return { ...line, container, fence: Boolean(fence), heading: Boolean(heading), marker: nesting!.length };
  };
  for (let i = 0; i < lines.length; i += 1) {
    const comment = commentEnd(i);
    const written = /^ {0,3}<(?:pre|textarea)/i.test(text(i)) ? verbatimEnd(i) : -1;
    const end = Math.max(codeEnd(i), verbatimEnd(i));
    const last = Math.max(i, comment, end);
    const run = lines.slice(i, last + 1);
    if (comment === -1 && written === -1 && end !== -1) code.push(...run);
    // What a comment holds opens no div.
    else if (last > i) prose.push(...run.map((line) => ({ ...line, container: divs.at(-1) ?? null, fence: false, heading: false, marker: 0 })));
    else prose.push(...run.map(read));
    i = last;
  }
  return { prose, code };
}
