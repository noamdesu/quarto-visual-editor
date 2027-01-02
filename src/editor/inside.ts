/**
 * The inside of a quote or a list item is a document of its own: the same lines, without what puts them in the block.
 * It is read and saved like one, and this puts its lines back where they were.
 */
import { align } from './align';
import { BLANK, opensBlock, type Block } from './blocks';

export interface Inside {
  /** The lines without their prefixes. */
  source: string;
  /** What stands before each line: `> `, a list marker, or the blanks that stand under one. */
  prefixes: readonly string[];
  /** Lines that leave the prefix out, as a paragraph that goes on may: `> one` and then `two`. */
  lazy: readonly boolean[];
  /** The blocks of `source`. */
  blocks: readonly Block[];
}

/** The lines of a text, each with the line ending after it. Even an empty text has one. */
function linesOf(text: string): { text: string; ending: string }[] {
  const parts = text.split(/(\r\n|\n|\r)/);
  return Array.from({ length: (parts.length + 1) / 2 }, (_, i) => ({ text: parts[2 * i]!, ending: parts[2 * i + 1] ?? '' }));
}

/**
 * The inside as it is now, with a prefix before each line. What is left of the original lines keeps the prefixes it had.
 * `mayLeaveOut` says whether a line that changed may still leave its prefix out.
 */
export function prefixed(kind: 'quote' | 'item', { source, prefixes, lazy }: Inside, text: string, mayLeaveOut: boolean): string {
  const before = linesOf(source).map((line) => line.text);
  // The marker needs text beside it. After a blank line the rest would fall out of the item.
  const after = linesOf(kind === 'item' ? text.replace(/^(?:[ \t]*(?:\r\n|\n|\r))+/, '') : text);
  const kept = align(before, after.map((line) => line.text));
  const isText = (line: number) => !BLANK.test(before[line]!);

  /** What an added line gets: the prefix of the nearest line above that shows one, or else below. A marker isn't repeated. */
  const shows = before.map((_, line) => isText(line) && !lazy[line] && !(kind === 'item' && line === 0));
  const first = shows.indexOf(true);
  const ownPrefix = kind === 'item' ? ' '.repeat(prefixes[0]!.length) : prefixes[0]!;
  let nearest = first === -1 ? ownPrefix : prefixes[first]!;
  const nearestAt = prefixes.map((prefix, line) => (shows[line] ? (nearest = prefix) : nearest));
  const firstBlank = before.findIndex((_, line) => line > 0 && !isText(line));
  const blank = firstBlank === -1 ? ownPrefix.trimEnd() : prefixes[firstBlank]!;

  let written = '';
  let free = 0; // The next original line that a changed one may stand for.
  let last = 0; // The original line written last.
  after.forEach((line, i) => {
    const isBlank = BLANK.test(line.text);
    let from = kept[i]!;
    if (from === -1 && !isBlank) {
      let until = kept.findIndex((index, later) => later > i && index !== -1);
      until = until === -1 ? before.length : kept[until]!;
      while (free < until && !isText(free)) free += 1;
      if (free < until) from = free;
    }
    if (from !== -1) {
      free = from + 1;
      last = from;
    }
    const goesOn = i > 0 && !BLANK.test(after[i - 1]!.text) && (kept[i] !== -1 || (mayLeaveOut && !opensBlock(line.text.trimStart(), true)));
    let prefix: string;
    if (kind === 'item' && i === 0) prefix = prefixes[0]!;
    else if (from === -1 || (kind === 'item' && from === 0) || (lazy[from] && !goesOn)) prefix = isBlank ? blank : nearestAt[last]!;
    else prefix = prefixes[from]!;
    // A `>` takes the blank after it as its own.
    written += prefix + (prefix.endsWith('>') && line.text.startsWith(' ') ? ' ' : '') + line.text + line.ending;
  });
  return written;
}
