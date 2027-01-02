/** Writes the parts of an edited paragraph so that Quarto 2 reads them as the editor shows them. */
import { opensBlock } from './blocks';
import { continuesAddress, endsInWord, isCitation, isHardBreakSource, oneLine, quoteRole, readInline, startsWithWord, type Part } from './inline';
import { delimit } from './marks';
import { NOTHING, type Visual } from './visual';

/** A part on its way to the file. What is typed has only the fields of a part. */
export interface Piece extends Part {
  /** The original part this one was kept from. */
  origin?: Part;
  /** What surrounds it is what surrounds it in the original. */
  settled?: boolean;
  /** The same, two parts each way. */
  settledFar?: boolean;
  /** A blank that the original has at the end of a line. */
  trailing?: boolean;
  /** For a delimiter, whether it is the first of the two. */
  opens?: boolean;
}

export const isBlank = (piece: Part | undefined) => piece !== undefined && !piece.protected && /^[ \t]$/.test(piece.text);
export const isLineEnd = (piece: Part | undefined) => piece !== undefined && !piece.protected && piece.text === '\n';
export const isHardBreak = (piece: Part | undefined) => piece !== undefined && piece.protected && isHardBreakSource(piece.source);
const MARKS: Visual = new Set(['marks'] as const);
const startsLine = (previous: Part | undefined) => previous === undefined || isLineEnd(previous) || isHardBreak(previous);

/** What the file should hold for the text of a paragraph or a heading, or for a phrase in the middle of one, so that Quarto reads what the editor shows. */
export function textSource(list: Piece[], partners: Map<Part, Part>, ending: string, where: 'paragraph' | 'heading' | 'phrase' = 'paragraph'): string {
  const inHeading = where === 'heading';
  const parts = delimit(tidy(inHeading ? onOneLine(list) : list));
  escapeCharacters(parts, partners, where === 'phrase' ? ['[', ']'] : [' ', ' ']);
  // One that is still bare would be read as an attribute list.
  if (inHeading) for (const part of parts) if (!part.protected && /^[{}]$/.test(part.source)) escape(part);
  separateConstructs(parts);
  partCitations(parts, inHeading
    ? [{ text: '', source: '<!-- -->', protected: true }, { text: ' ', source: ' ', protected: false }]
    : [{ text: '\n', source: ending, protected: false }]);
  // The marker of a heading comes first, so nothing after it can open another block.
  if (!inHeading) escapeLineStarts(parts, where === 'phrase');
  return parts.map((part) => part.source).join('');
}

/** A heading ends with its line. */
function onOneLine(list: Piece[]): Piece[] {
  const parts: Piece[] = [];
  for (const part of list) {
    const { trailing: _, ...piece } = part;
    if (!isLineEnd(part) && !isHardBreak(part)) parts.push(part.protected ? { ...piece, source: oneLine(part.source) } : piece);
    else if (!isBlank(parts.at(-1))) parts.push({ text: ' ', source: ' ', protected: false });
  }
  return parts;
}

/** Drops blank lines, which would end the paragraph, and blanks an edit left at the edge of a line. */
function tidy(list: Piece[]): Piece[] {
  const parts: Piece[] = [];
  const trim = () => {
    let start = parts.length;
    while (isBlank(parts[start - 1])) start -= 1;
    parts.push(...parts.splice(start).filter((part) => part.trailing));
  };
  for (const part of list) {
    if (isLineEnd(part)) {
      trim();
      if (!startsLine(parts.at(-1))) parts.push(part);
    } else if (parts.length || !(isBlank(part) || (isHardBreak(part) && !part.settled))) parts.push(part);
  }
  trim();
  while (isLineEnd(parts.at(-1)) || (isHardBreak(parts.at(-1)) && !parts.at(-1)!.settled)) {
    parts.pop();
    trim();
  }
  return parts;
}

const escape = (part: Piece) => { part.source = `\\${part.source}`; };
/** Runs that would become a dash or an ellipsis. Escaping some of the characters keeps them all. */
export const isRun = <T extends Part>(part: T | undefined): part is T => part !== undefined && !part.protected && /^(?:-{2,}|\.{3,})$/.test(part.source);
const spellOut = (part: Piece) => {
  part.source = part.source.replace(/--/g, '-\\-').replace(/\.{3}/g, '..\\.');
};
const isEscaped = (part: Piece) => !part.protected && part.source !== part.text && part.source.startsWith('\\');
const isMark = (part: Piece | undefined): part is Piece =>
  part !== undefined && !part.protected && !isEscaped(part) && /^[!-/:-@[-`{-~]$/.test(part.text);

/** What stands before the first part and after the last. */
type Edges = readonly [string, string];

/** Escapes what Quarto would take for markup, or refuse as markup left open. */
function escapeCharacters(parts: Piece[], partners: Map<Part, Part>, edges: Edges): void {
  const place = new Map(parts.map((part, i) => [part.origin, i]));
  const text = (i: number) => parts[i]?.source ?? '';
  const intact = (i: number) => {
    const { opens, closes } = quoteRole(parts[i]!.text, text(i - 1), text(i + 1));
    const partner = place.get(partners.get(parts[i]!.origin!)!);
    return partner !== undefined && (partner > i ? opens : closes);
  };
  parts.forEach((part, i) => {
    const { origin } = part;
    if (!origin && isRun(part)) spellOut(part);
    if (!isMark(part)) return;
    if (origin && partners.has(origin)) {
      // A quotation the file already had stays one only while both of its marks still work.
      const partner = place.get(partners.get(origin)!);
      if (partner === undefined || !intact(i) || !intact(partner)) escape(part);
    } else if ((!part.settled && needsEscape(part.text, parts, i, edges)) || (!part.settledFar && isMisread(part.text, parts, i))) escape(part);
  });
}

function needsEscape(mark: string, parts: Piece[], i: number, edges: Edges): boolean {
  const previous = parts[i - 1]?.source ?? edges[0];
  const next = parts[i + 1]?.source ?? edges[1];
  const alone = /\s$/.test(previous) && /^\s/.test(next);
  switch (mark) {
    case '\\': case '`': case '$': case '[': case ']': case '{': case '}': case '"':
      return true;
    case '*':
      return !alone;
    case '@':
      // An address such as a@b.com is plain text.
      return !alone && !continuesAddress(previous);
    case '_': case "'":
      // A vowel mark right after it doesn't make it part of the word.
      return !(endsInWord(previous) && startsWithWord(next) && !/^\p{M}/u.test(next));
    case '~': case '^':
      return parts[i - 1]?.delimiter === true || parts[i + 1]?.delimiter === true || hasScriptMark(parts, i);
    case '<':
      return next === '!' || (!/^[\s>]/.test(next) && parts.slice(i).some((part) => part.source.includes('>')));
    case '(':
      return parts[i - 1]?.protected === true && previous.endsWith(']');
    default:
      return false;
  }
}

/** Whether another `~` or `^` still stands in the same run without spaces, where the two could pair or be left open. */
function hasScriptMark(parts: Piece[], i: number): boolean {
  for (const step of [-1, 1]) {
    for (let at = i + step; parts[at] && !/^\s/.test(parts[at]!.text); at += step) {
      if (/[~^]/.test(parts[at]!.text) && !isEscaped(parts[at]!)) return true;
    }
  }
  return false;
}

/** Quirks of Quarto 2 that depend on what is two parts away: `a_b@c` and `a'b@c` aren't addresses, and `- @key` is read as `-@key`. */
function isMisread(mark: string, parts: Piece[], i: number): boolean {
  if (mark === '@') return /^[_']$/.test(parts[i - 2]?.source ?? '') && endsInWord(parts[i - 1]!.source);
  if (mark !== '-') return false;
  let beyond = i + 1;
  while (isBlank(parts[beyond])) beyond += 1;
  return beyond > i + 1 && parts[beyond]?.source.startsWith('@') === true;
}

/** Quarto 2 takes a span after a citation and a space for its locator, but not one on the next line or after a comment. */
function partCitations(parts: Piece[], between: Piece[]): void {
  for (let i = parts.length - 1; i > 1; i -= 1) {
    let start = i;
    while (isBlank(parts[start - 1])) start -= 1;
    const [cited, span] = [parts[start - 1], parts[i]!];
    if (start === i || span.settledFar || !span.protected || !/^\[[^]*\}$/.test(span.source) || !cited?.protected || !isCitation(cited.source)) continue;
    parts.splice(start, i - start, ...between.map((piece) => ({ ...piece })));
    i = start;
  }
}

/**
 * Reads the paragraph back and repairs every place where it doesn't say what the editor shows:
 * text that would become a construct is escaped, and a construct that its new neighbour would
 * break or absorb gets a space.
 */
function separateConstructs(parts: Piece[]): void {
  const visual = parts.some(({ delimiter }) => delimiter) ? MARKS : NOTHING;
  for (let tries = parts.length * 2; tries > 0; tries -= 1) {
    const constructs: Construct[] = [];
    let at = 0;
    for (const { source, protected: construct } of readInline(parts.map((part) => part.source).join(''), visual)) {
      if (construct) constructs.push({ at, source });
      at += source.length;
    }
    if (!repair(parts, constructs)) return;
  }
}

interface Construct { at: number; source: string }

/** Makes one repair. False when there is nothing left to repair. */
function repair(parts: Piece[], read: Construct[]): boolean {
  let at = 0;
  let found = 0;
  const space = (i: number) => parts.splice(i, 0, { text: ' ', source: ' ', protected: false });
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i]!;
    const end = at + part.source.length;
    const construct = read[found];
    if (part.protected) {
      if (construct?.at === at && construct.source === part.source) {
        found += 1;
      } else if (part.delimiter) {
        // A space inside would leave the formatting open, so it goes outside.
        const [outer, edge, where] = part.opens ? [parts[i - 1], /\s$/, i] as const : [parts[i + 1], /^\s/, i + 1] as const;
        if (!outer || outer.delimiter || edge.test(outer.source)) return false;
        space(where);
        return true;
      } else if (construct?.at === at && construct.source.length > part.source.length) {
        if (isMark(parts[i + 1])) escape(parts[i + 1]!);
        else space(i + 1);
        return true;
      } else {
        // Its neighbours keep it from being read. A space on each side that touches a word frees it.
        const next = parts[i + 1];
        const previous = parts[i - 1];
        if (next && !/^\s/.test(next.source)) space(i + 1);
        if (previous && !/\s$/.test(previous.source)) space(i);
        return next !== parts[i + 1] || previous !== parts[i - 1];
      }
    } else if (construct && construct.at >= at && construct.at < end) {
      if (!isMark(part)) return false;
      escape(part);
      return true;
    }
    at = end;
  }
  return false;
}

/** Escapes a line start that would open a heading, a list, a quote or another block. */
function escapeLineStarts(parts: Piece[], phrase: boolean): void {
  for (let i = 0; i < parts.length; i += 1) {
    const first = i === 0;
    if (!startsLine(parts[i - 1]) || (first && phrase)) continue;
    let end = i;
    while (end < parts.length && !isLineEnd(parts[end]) && !isHardBreak(parts[end])) end += 1;
    let start = i;
    while (isBlank(parts[start])) start += 1;
    if (start >= end) continue;
    if (parts[start]!.protected) {
      // `[^1]:` and `[name]:` would define a note or a link.
      const colon = parts[start + 1];
      if (parts[start]!.source.endsWith(']') && isMark(colon) && colon.text === ':' && (first || !colon.settledFar)) escape(colon);
      continue;
    }
    if (!opensBlock(parts.slice(i, end).map((part) => part.source).join(''), first)) continue;
    // A list marker such as `1.` or `a)` starts with a letter or digit, so its punctuation is escaped.
    const mark = isMark(parts[start]) || isRun(parts[start]) ? parts[start] : parts[start + 1];
    if (isRun(mark)) spellOut(mark);
    else if (isMark(mark)) escape(mark);
  }
}
