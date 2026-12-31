/** Finds the blocks of a document by their first and last lines. */

import { explicitDirection, type Direction } from './direction';

/** All but `paragraph` are raw blocks: shown and edited as they are written. `source` is anything not edited visually yet. */
export type BlockKind = 'metadata' | 'code' | 'paragraph' | 'source';

/** Offsets into the whole text. The line ending after a block isn't part of it. */
export interface Block {
  kind: BlockKind;
  from: number;
  to: number;
  unclosed?: Unclosed;
  /** For a paragraph alone in a div that only sets its direction: that direction, and where the paragraph itself is. */
  wrapped?: Wrapped;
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

const BLANK = /^[ \t]*$/;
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

/** Finds where the construct that opens on a line ends. */
function constructs(source: string) {
  const lines = splitLines(source);
  const text = (i: number) => lines[i]!.text;
  const blank = (i: number) => i >= lines.length || BLANK.test(text(i));
  const find = (from: number, test: (line: string) => boolean) => {
    for (let i = from; i < lines.length; i += 1) if (test(text(i))) return i;
    return -1;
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
    const end = find(i + 1, (line) => close.test(line));
    // Inside a quote, a fence with no end is too doubtful to claim the rest of the file.
    return end !== -1 || prefix.includes('>') ? end : openEnd(i, 'code');
  }

  /** A comment may open anywhere in a line. This is only for one that runs past its own line. */
  function commentEnd(i: number): number {
    const open = (line: string) => line.lastIndexOf('<!--') > line.lastIndexOf('-->');
    if (!open(text(i))) return -1;
    return find(i + 1, (line) => line.includes('-->') && !open(line));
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
    if (tag) return find(i, (line) => line.toLowerCase().includes(`</${tag.toLowerCase()}`));
    if (environment) return find(i, (line) => line.includes(`\\end{${environment}}`));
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
    if (i === 0 && /^---[ \t]*$/.test(text(0)) && !blank(1)) {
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

/** Finds the blocks in order. Whatever lies between two of them is blank. */
export function scan(source: string): Block[] {
  const { lines, text, blank, codeEnd, commentEnd, delimited, found: state } = constructs(source);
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
  for (let i = 0; i < lines.length; i += 1) {
    if (blank(i)) continue;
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
    for (;;) {
      const comment = commentEnd(i);
      if (comment !== -1) {
        commented = true;
        i = comment;
      }
      if (blank(i + 1) || codeEnd(i + 1) !== -1 || DIV_OPEN.test(text(i + 1))) break;
      i += 1;
    }
    const run = lines.slice(first, i + 1).map((line) => line.text);
    const plain = !commented && !run.some((line, at) => opensBlock(line, at === 0));
    add(plain ? 'paragraph' : 'source', first, i, unclosed);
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
