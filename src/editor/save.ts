/**
 * Writes the edited document. The original text is the baseline: whatever the edited document
 * still shares with it is copied from it, and only what is new is written as Markdown.
 */
import { Mark as ProseMirrorMark, type Node as ProseMirrorNode } from '@tiptap/pm/model';
import { align } from './align';
import { isTextKind, shownSource, type Block } from './blocks';
import { directionalDiv, explicitDirection, isBare, withDirection, type Direction } from './direction';
import { holdsText, type QmdDocument } from './document';
import { prefixed } from './inside';
import { FENCE_FIRST, FENCE_LAST, lineCount, mend, SEAM } from './seams';
import { isBlank, isHardBreak, isLineEnd, isRun, textSource, type Piece } from './escape';
import { pieces, readInline, startsWithWord, undirected, type Mark, type MarkName, type Part } from './inline';
import type { Visual } from './visual';

/** Stands between two paragraphs where parts are compared. No part can contain it. */
const BREAK = '\0break';
/** Direction belongs in markup. These are kept where the file has them and never added. */
const BIDI_CONTROLS = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

const keyOf = (part: Part) => (part.protected ? `\0${part.source}` : part.text);
/** The same, and the formatting it stands in, in whatever order. */
const formattedKey = (part: Part) =>
  keyOf(part) + (part.marks ?? []).map(({ name, delimiter }) => `\0${name}${delimiter}`).sort().join('');
const keys = new WeakMap<readonly Part[], string>();
/** What a paragraph shows, as one string to compare. */
function joined(parts: readonly Part[]): string {
  let key = keys.get(parts);
  if (key === undefined) keys.set(parts, key = parts.map(formattedKey).join(''));
  return key;
}

/** What a paragraph holds but for the delimiters of its formatting, which are written anew around what they belong to. */
function textParts(source: string, visual: Visual): Part[] {
  const all = readInline(source, visual);
  const places = new Map<number, number>();
  all.forEach((part, i) => { if (!part.delimiter) places.set(i, places.size); });
  return all.filter((part) => !part.delimiter).map((part) => (part.pair === undefined ? part : { ...part, pair: places.get(part.pair)! }));
}

/** What each paragraph shows. Nodes never change, so an untouched paragraph is read once. */
const shown = new WeakMap<ProseMirrorNode, Part[]>();
function partsOf(paragraph: ProseMirrorNode): Part[] {
  let parts = shown.get(paragraph);
  if (!parts) {
    // Adjoining text nodes are one text, so that a word is never cut in two.
    const list: Part[] = [];
    let text = '';
    let set: readonly ProseMirrorMark[] = ProseMirrorMark.none;
    const marks = () => (set.length ? { marks: set.map(({ type, attrs }): Mark => ({ name: type.name as MarkName, delimiter: attrs.delimiter as string })) } : {});
    const flush = () => {
      for (const piece of pieces(text.replace(/\r\n?/g, '\n'))) list.push({ text: piece, source: piece, protected: false, ...marks() });
      text = '';
    };
    paragraph.forEach((node) => {
      if (!ProseMirrorMark.sameSet(node.marks, set)) {
        flush();
        set = node.marks;
      }
      if (node.isText) {
        text += node.text!;
        return;
      }
      flush();
      const source = node.attrs.source as string;
      list.push({ text: source, source, protected: true, ...marks() });
    });
    flush();
    parts = list;
    shown.set(paragraph, parts);
  }
  return parts;
}

/** A paragraph or a heading. They take each other's place, so they are compared and written together. */
interface TextBlock {
  parts: Part[];
  /** For a paragraph, 0. */
  level: number;
  /** The attribute list of a heading, which its `direction` may have left behind. */
  attributes: string;
  /** Set by a heading's attributes, or by a div around a paragraph. The directional div around it, if it has one, is included in `from` and `to`, and not in `inner`. */
  direction: Direction | null;
  from: number;
  to: number;
  inner: { from: number; to: number };
}
/** A paragraph as the editor has it now. */
type Shown = Pick<TextBlock, 'parts' | 'level' | 'attributes' | 'direction'>;
const isSame = (one: Shown, other: Shown) =>
  one.level === other.level && one.direction === other.direction && one.attributes === other.attributes;
const isHeading = (one: Shown | undefined) => one !== undefined && one.level > 0;
/** Goes into a gap that came from the original. Only a heading can do without a blank line there. */
const parted = (...sides: (Shown | undefined)[]) => (sides.some(isHeading) ? '' : SEAM);
const text = ({ parts }: Shown) => joined(parts);
function shownIn(node: ProseMirrorNode): Shown {
  const { level = 0, attributes = '', direction } = node.attrs as { level?: number; attributes?: string; direction: Direction | null };
  return { parts: partsOf(node), level, attributes: level ? attributes : '', direction };
}

/** Remembers how the original's paragraphs read, for as long as the document is open. */
const originals = new WeakMap<readonly Block[], TextBlock[]>();
function paragraphsOf(source: string, blocks: readonly Block[], visual: Visual): TextBlock[] {
  let paragraphs = originals.get(blocks);
  if (!paragraphs) {
    paragraphs = blocks.filter(({ kind }) => isTextKind(kind))
      .map(({ from, to, wrapped, heading }) => {
        const inner = heading ?? wrapped ?? { from, to };
        const { level = 0, attributes = '' } = heading ?? {};
        return { from, to, inner, level, attributes, direction: wrapped?.direction ?? explicitDirection(attributes), parts: textParts(source.slice(inner.from, inner.to), visual) };
      });
    originals.set(blocks, paragraphs);
  }
  return paragraphs;
}

const isEmpty = ({ parts }: Shown) => parts.every((part) => !part.protected && /^[ \t\n]$/.test(part.text));
/**
 * Which of these go into the file. An empty paragraph or heading doesn't: it looks like a blank line, and Quarto 2 would
 * number the heading. Only an empty heading that the file already had stays.
 */
function writtenOf(old: TextBlock[], nodes: ProseMirrorNode[]): ProseMirrorNode[] {
  const all = nodes.map(shownIn);
  if (!all.some(isEmpty)) return nodes;
  const kept = keptFrom(old, all);
  return nodes.filter((_, i) => !isEmpty(all[i]!) || (isHeading(all[i]) && kept[i] !== -1));
}

/** `texts` has the inside of each of `nodes`, the paragraphs and headings that no other block holds. */
interface Written { saved: string; nodes: ProseMirrorNode[]; texts: string[] }

export const serialize = (document: QmdDocument): string => write(document).saved;

function write(document: QmdDocument): Written {
  const { source, blocks, root } = document;
  const front = root.firstChild;
  if (front?.attrs.kind !== 'metadata' || blocks[0]?.kind === 'metadata') return writeBlocks(document);
  // Front matter that was added goes above everything else, which is written as if it weren't there.
  const rest = writeBlocks({ ...document, root: root.copy(root.content.cut(front.nodeSize)) });
  if (!front.childCount) return rest;
  const [, mark, body] = /^(\ufeff?)([^]*)$/.exec(rest.saved)!;
  const ending = endingNear(source, 0);
  const written = front.textContent.replace(BIDI_CONTROLS, '').replaceAll('\n', ending);
  return { ...rest, saved: mark + written + ending + (/^[ \t]*(?:[\r\n]|$)/.test(body!) ? '' : ending) + body };
}

/** `root` may also be a block that holds others, and `source` its inside. `ending` is for one that has no line ending of its own. */
function writeBlocks({ source, blocks, root, visual }: QmdDocument, ending?: string): Written {
  const written: string[] = [];
  const nodes: ProseMirrorNode[] = [];
  const paragraphs = paragraphsOf(source, blocks, visual);
  const findMoved = movedFrom(paragraphs, root);
  const start = source.startsWith('\ufeff') ? 1 : 0;
  let saved = source.slice(0, start);
  let at = start; // Everything before this is in `saved`.
  let next = 0; // The next original paragraph.
  let child = 0;
  let front = 0; // Where the front matter ends in `saved`.
  // Other blocks are edited but never added or removed, so they divide both documents into the same stretches of paragraphs.
  for (let i = 0; i <= blocks.length; i += 1) {
    const block = blocks[i];
    if (block && isTextKind(block.kind)) continue;
    const old: TextBlock[] = [];
    while (paragraphs[next] && (!block || paragraphs[next]!.from < block.from)) old.push(paragraphs[next++]!);
    const run: ProseMirrorNode[] = [];
    for (; child < root.childCount && holdsText(root.child(child)); child += 1) run.push(root.child(child));
    const now = writtenOf(old, run);
    nodes.push(...now);
    const to = block ? block.from : source.length;
    saved += stretch(source, old, now.map(shownIn), findMoved, written, { from: at, to, after: at > start, before: block !== undefined, ending: endingNear(source, at, ending), visual });
    if (block) {
      const node = root.maybeChild(child);
      const holds = block.kind === 'quote' || block.kind === 'list';
      if (node?.type.name !== (holds ? block.kind : 'source')) throw new Error('not saved, because a block is missing');
      child += 1;
      const near = endingNear(source, block.from, ending);
      const text = holds ? holderSource(source, block, node, visual, near) : rawSource(source, block, node.textContent, near);
      const loose = (fence: RegExp) => (fence.test(source.slice(block.from, block.to)) && !fence.test(text) ? SEAM : '');
      saved += loose(FENCE_FIRST) + text + loose(FENCE_LAST);
      at = block.to;
      if (block.kind === 'metadata') front = saved.length;
    }
  }
  return { saved: mend(saved, endingNear(source, source.length, ending), front), nodes, texts: written };
}

/** A line may leave out the prefixes of all the blocks it is in, but not of some. Where lines came or went, one that changed gets them all. */
function holderSource(source: string, block: Block, node: ProseMirrorNode, visual: Visual, ending: string): string {
  const text = heldSource(source, block, node, visual, ending, true);
  return lineCount(text) === lineCount(source.slice(block.from, block.to)) ? text : heldSource(source, block, node, visual, ending, false);
}

/** A block that holds others: each of them is saved as a document is, and its lines get their prefixes back. */
function heldSource(source: string, { kind, from, to, inside, items = [] }: Block, node: ProseMirrorNode, visual: Visual, ending: string, mayLeaveOut: boolean): string {
  if (inside) {
    const { saved } = writeBlocks({ ...inside, root: node, visual }, ending);
    return saved === inside.source ? source.slice(from, to) : prefixed(kind as 'quote' | 'item', inside, saved, mayLeaveOut);
  }
  if (node.childCount !== items.length) throw new Error('not saved, because a list item is missing');
  let written = '';
  let at = from;
  items.forEach((item, i) => {
    written += source.slice(at, item.from) + heldSource(source, item, node.child(i), visual, ending, mayLeaveOut);
    at = item.to;
  });
  return written;
}

/** A raw block is written exactly as it was typed. What it keeps of the original has its own line endings and bidi controls. */
function rawSource(source: string, { from, to }: Block, text: string, ending: string): string {
  const original = source.slice(from, to);
  if (text === shownSource(original)) return original;
  const before = pieces(original);
  const after = pieces(shownSource(text));
  let written = '';
  const kept = align(before.map(shownSource), after);
  // A control whose line moved is written where it went. The block never gets more of them than it had.
  const matched = new Set(kept);
  const moved = before.filter((piece, index) => !matched.has(index) && piece.search(BIDI_CONTROLS) !== -1);
  kept.forEach((index, i) => {
    const piece = after[i]!;
    if (piece === '\n') written += ending = before[index] ?? ending;
    else if (index !== -1) written += before[index]!;
    else if (moved.includes(piece)) written += moved.splice(moved.indexOf(piece), 1)[0]!;
    else written += piece.replace(BIDI_CONTROLS, '');
  });
  return written;
}

/** The original of a paragraph that now stands somewhere else. */
type FindMoved = (shown: Shown) => TextBlock | undefined;
function movedFrom(paragraphs: TextBlock[], root: ProseMirrorNode): FindMoved {
  let originals: Map<string, TextBlock> | undefined;
  const exact = (one: Shown) => `${isHeading(one)}\0${text(one)}`;
  return (shown) => {
    originals ??= new Map(paragraphs.flatMap((paragraph) => [[text(paragraph), paragraph], [exact(paragraph), paragraph]] as const));
    const key = text(shown);
    const original = originals.get(exact(shown)) ?? originals.get(key);
    if (!original?.parts.some(({ source }) => source.search(BIDI_CONTROLS) !== -1)) return original;
    // A copy may not add bidi controls. A paragraph that only moved keeps its own.
    const count = (keys: string[]) => keys.filter((other) => other === key).length;
    const shownNow = root.children.filter(holdsText).map((node) => joined(partsOf(node)));
    return count(shownNow) <= count(paragraphs.map((paragraph) => joined(paragraph.parts))) ? original : undefined;
  };
}

/** Where a stretch lies in the source, whether another block comes `before` its end or `after` its start, and how to read and write there. */
interface Place { from: number; to: number; after: boolean; before: boolean; ending: string; visual: Visual }

/** For each paragraph, the original it was kept from, or -1. A change of direction or style alone keeps it. */
function keptFrom(old: TextBlock[], now: Shown[]): number[] {
  const whole = (paragraph: Shown) => `${paragraph.level} ${paragraph.direction} ${paragraph.attributes}\0${text(paragraph)}`;
  const kept = align(old.map(whole), now.map(whole));
  let last = -1;
  for (let i = 0; i < now.length; i += 1) {
    if (kept[i] !== -1) {
      last = kept[i]!;
      continue;
    }
    let end = i;
    while (end < now.length && kept[end] === -1) end += 1;
    const among = old.slice(last + 1, end < now.length ? kept[end] : old.length);
    align(among.map(text), now.slice(i, end).map(text)).forEach((index, j) => { if (index !== -1) kept[i + j] = last + 1 + index; });
    i = end - 1;
  }
  return kept;
}

function stretch(source: string, old: TextBlock[], now: Shown[], findMoved: FindMoved, written: string[], { from, to, after, before, ending, visual }: Place): string {
  const kept = keptFrom(old, now);
  const inside = ({ inner }: TextBlock) => source.slice(inner.from, inner.to);
  if (old.length === now.length && kept.every((index, i) => index === i && isSame(old[i]!, now[i]!))) {
    written.push(...old.map(inside));
    return source.slice(from, to);
  }
  const separator = ending + ending;

  /** Puts a paragraph in the div its direction asks for, and the markup of a heading around its text: the original's, or else new. */
  const wrap: Wrap = (text, shown, original) => {
    written.push(text);
    if (isHeading(shown)) return headingSource(source, text, shown, isHeading(original) ? original : undefined);
    const { direction } = shown;
    if (!direction || !text) return text;
    if (!original?.direction || isHeading(original)) {
      const { before, after } = directionalDiv(direction, ending);
      return before + text + after;
    }
    const open = source.slice(original.from, original.inner.from);
    return (direction === original.direction ? open : withDirection(open, direction)) + text + source.slice(original.inner.to, original.to);
  };
  const copy = (original: TextBlock, shown: Shown) => (isHeading(original) === isHeading(shown) ? wrap(inside(original), shown, original)
    : rewrite([original], [shown], [], ending, wrap, visual));
  /** What stands between an original paragraph and the one before it. */
  const gapBefore = (index: number) => source.slice(old[index - 1]!.to, old[index]!.from);
  /** The same beside another block, whose neighbour may have had no blank line there because of its markup. */
  const edge = (was: TextBlock | undefined, is: Shown | undefined) => (was?.direction || isHeading(was) ? parted(is) : '');

  let lead = source.slice(from, old[0]?.from ?? to) + edge(old[0], now[0]);
  let trail = old.length ? edge(old.at(-1), now.at(-1)) + source.slice(old.at(-1)!.to, to) : '';
  if (!now.length) {
    // One of the two gaps goes with the paragraphs. The end of the file stays as it was.
    if (after && before) return lineCount(trail) > lineCount(lead) ? trail : lead;
    return after ? trail : before ? lead : lead + trail;
  }
  if (!old.length) {
    const gap = lead;
    lead = !after ? (before ? gap : '') : before && lineCount(gap) > 1 ? gap : separator;
    trail = before ? separator : gap;
  }

  let body = '';
  let last = -1; // The last original paragraph that was copied or replaced.
  for (let i = 0; i < now.length;) {
    if (kept[i] !== -1) {
      const index = kept[i]!;
      if (i > 0) body += last !== -1 ? gapBefore(index) + parted(now[i - 1], now[i]) : separator;
      body += copy(old[index]!, now[i]!);
      last = index;
      i += 1;
      continue;
    }
    // A run of changed paragraphs, against the originals between its unchanged neighbours.
    let end = i;
    while (end < now.length && kept[end] === -1) end += 1;
    const until = end < now.length ? kept[end]! : old.length;
    const replaced = old.slice(last + 1, until);
    if (i > 0) body += replaced.length && last !== -1 ? gapBefore(last + 1) + parted(now[i - 1], now[i]) : separator;
    // Moved paragraphs are copied from where they were, and the rest is written between them.
    let first = i;
    let moved = 0;
    const write = (upTo: number) => {
      if (first === upTo) return;
      if (moved) body += separator;
      body += rewrite(replaced, now.slice(first, upTo), replaced.slice(1).map((_, k) => gapBefore(last + 2 + k)), ending, wrap, visual);
      moved += 1;
    };
    for (let j = i; j < end; j += 1) {
      const original = findMoved(now[j]!);
      if (!original) continue;
      write(j);
      if (moved) body += separator;
      body += copy(original, now[j]!);
      moved += 1;
      first = j + 1;
    }
    write(end);
    last = until - 1;
    i = end;
  }
  return lead + body + trail;
}

/** The line ending used just before `at`, or else the first one in the text. */
function endingNear(source: string, at: number, otherwise = '\n'): string {
  const before = source.slice(0, at).match(/\r\n|\n|\r/g);
  return before?.at(-1) ?? /\r\n|\n|\r/.exec(source)?.[0] ?? otherwise;
}

/** Quotation marks point at each other by their place in what was read as one text. */
function pairUp(parts: readonly Part[], partners: Map<Part, Part>): void {
  for (const part of parts) if (part.pair !== undefined) partners.set(part, parts[part.pair]!);
}

type Wrap = (text: string, shown: Shown, original?: TextBlock) => string;

/** A heading with its text, written with as much of the original's markup as still fits. */
function headingSource(source: string, text: string, shown: Shown, original?: TextBlock): string {
  const { level, direction } = shown;
  const hashes = '#'.repeat(level);
  // Blanks may stand on both sides of it. They are part of the markup.
  const [, indent = '', blanks = ''] = original ? /^( *)#+([ \t]*)/.exec(source.slice(original.from, original.inner.from))! : [];
  const isKept = original && source.slice(original.inner.from, original.inner.to) === text;
  let end = original ? source.slice(original.inner.to, original.to) : '';
  if (!original || original.attributes !== shown.attributes || original.direction !== direction) {
    const attributes = attributesOf(shown);
    end = attributes && ` ${attributes}`;
  // Right after new text, they may become those of a link or a span.
  } else if (!isKept && end.startsWith('{')) end = ` ${end}`;
  return text || end.trim() ? `${indent}${hashes}${blanks || ' '}${text}${text ? end : end.trimStart()}` : indent + hashes;
}

/** The attribute list of a heading, with the direction it has now. */
function attributesOf({ attributes, direction }: Shown): string {
  if (explicitDirection(attributes) === direction) return attributes;
  // Quarto 2 refuses anything beside the short form of `.unnumbered`.
  const long = attributes.replace(/^\{[ \t]*-[ \t]*\}$/, '{.unnumbered}') || '{}';
  const changed = withDirection(long, direction ?? 'auto');
  return isBare(changed) ? '' : changed;
}

/** With more moves than this in one place, what is left counts as typed. */
const MOVES = 20;

/**
 * Adds to `kept` what has moved past something else that was kept. A dash alone may as well have been typed, so a paragraph
 * counts as moved only where a word and what stands beside it are both found again. For the same reason, a mark that was
 * found alone in a paragraph that kept its words from another one is given up.
 */
function keepMoved(before: readonly Part[], after: readonly Part[], kept: number[]): void {
  const isText = (part: Part) => part.text !== BREAK && part.text !== SEAM;
  const paragraphOf = (parts: readonly Part[]) => parts.map(((at) => (part: Part) => (part.text === BREAK ? at++ : at))(0));
  const [from, to] = [paragraphOf(before), paragraphOf(after)];
  const isWord = (i: number) => !after[i]!.protected && startsWithWord(after[i]!.text);
  const words = new Set(kept.flatMap((index, i) => (index !== -1 && isWord(i) ? [`${from[index]} ${to[i]}`, `${to[i]}`] : [])));
  const alone = kept.flatMap((index, i) => (index !== -1 && isText(after[i]!) && !after[i]!.protected && !isWord(i)
    && words.has(`${to[i]}`) && !words.has(`${from[index]} ${to[i]}`)
    && ![-1, 1].some((step) => kept[i + step] === index + step) ? [i] : []));
  for (const i of alone) kept[i] = -1;
  const used = new Set(kept);
  for (let moves = 0; moves < MOVES; moves += 1) {
    const old = before.flatMap((part, i) => (!used.has(i) && isText(part) ? [i] : []));
    const now = after.flatMap((part, i) => (kept[i] === -1 && isText(part) ? [i] : []));
    if (!old.length || !now.length) return;
    const found = new Map(align(old.map((i) => keyOf(before[i]!)), now.map((i) => keyOf(after[i]!)))
      .flatMap((index, i) => (index === -1 ? [] : [[now[i]!, old[index]!] as const])));
    const pair = (i: number) => `${from[found.get(i)!]} ${to[i]}`;
    const moved = new Set([...found].filter(([i, index]) => isWord(i)
      && [-1, 1].some((step) => found.get(i + step) === index + step)).map(([i]) => pair(i)));
    if (!moved.size) return;
    for (const [i, index] of found) {
      if (!moved.has(pair(i))) continue;
      kept[i] = index;
      used.add(index);
    }
  }
}

/** `gaps` holds what stood between the original paragraphs. */
function rewrite(old: TextBlock[], now: Shown[], gaps: string[], ending: string, wrap: Wrap, visual: Visual): string {
  const breakPart: Part = { text: BREAK, source: '', protected: false };
  const flatten = (list: Part[][]) => list.flatMap((parts, i) => (i ? [breakPart, ...parts] : parts));
  const after = flatten(now.map(({ parts }) => parts));
  // A span that lost its direction may show its inside now, which is kept as it was written there.
  const still = new Set(after.map((part) => (part.protected ? part.source : '')));
  const partners = new Map<Part, Part>();
  const edge: Part = { text: SEAM, source: '', protected: false };
  const lists = old.map(({ parts }) => {
    pairUp(parts, partners);
    return parts.flatMap((part) => {
      const inside = part.protected && !still.has(part.source) ? undirected(part.source) : undefined;
      if (!inside?.bare) return [part];
      const inner = textParts(inside.source, visual);
      pairUp(inner, partners);
      return [edge, ...inner, edge];
    });
  });
  const before = flatten(lists);
  const kept = align(before.map(keyOf), after.map(keyOf));
  keepMoved(before, after, kept);
  // A bidi control inside a construct that changed is still in the file, and stays there.
  const matched = new Set(kept);
  const loose = before.flatMap((part, i) => (matched.has(i) ? [] : part.source.match(BIDI_CONTROLS) ?? []));
  const known = (control: string) => {
    const at = loose.indexOf(control);
    return at === -1 ? '' : loose.splice(at, 1)[0]!;
  };
  const gapAt = new Map<number, string>();
  before.forEach((part, i) => { if (part === breakPart) gapAt.set(i, gaps[gapAt.size]!); });

  const neighbour = (list: Part[], at: number) => (list[at] ? formattedKey(list[at]!) : BREAK);
  let written = '';
  let paragraph: Piece[] = [];
  let finished = 0;
  // A paragraph keeps the div of the one its text comes from, or of the one it replaces.
  let owner: TextBlock | undefined;
  const ownerAt = before.map(((at) => (part: Part) => old[part === breakPart ? at++ : at])(0));
  const finish = () => {
    owner ??= old.length === now.length ? old[finished] : undefined;
    written += wrap(textSource(paragraph, partners, ending, isHeading(now[finished]) ? 'heading' : 'paragraph'), now[finished]!, owner);
    paragraph = [];
    owner = undefined;
    finished += 1;
  };
  after.forEach((part, i) => {
    const index = kept[i]!;
    if (part === breakPart) {
      finish();
      written += index === -1 ? ending + ending : gapAt.get(index)! + parted(now[finished - 1], now[finished]);
      return;
    }
    const origin = index === -1 ? undefined : before[index];
    if (origin) {
      owner ??= ownerAt[index];
      const same = (step: number) => neighbour(before, index + step) === neighbour(after, i + step);
      const settled = same(-1) && same(0) && same(1);
      let next = index;
      while (isBlank(before[next])) next += 1;
      const trailing = next > index && (!before[next] || before[next] === breakPart || isLineEnd(before[next]));
      paragraph.push({ ...origin, marks: part.marks ?? [], origin, settled, settledFar: settled && same(-2) && same(2), trailing });
      return;
    }
    const added = part.source.replace(BIDI_CONTROLS, known).replace(/\r\n|\n|\r/g, ending);
    if (added) paragraph.push({ ...part, source: added });
  });
  finish();
  return written;
}

/** Where something is in a paragraph, counted as the editor counts: a construct is one place long. */
export interface Range { from: number; to: number }
export const sizeOf = (part: Part) => (part.protected ? 1 : part.text.length);

/**
 * A selection without the blanks and line breaks at its edges, and with the whole of a dash or an ellipsis it cuts through.
 * A dash at the start stays out too: `[--` marks a deletion in Quarto 2.
 */
export function trimmed(paragraph: ProseMirrorNode, { from, to }: Range): Range {
  let at = 0;
  const solid = partsOf(paragraph).flatMap((part) => {
    const place = { from: at, to: at += sizeOf(part) };
    const start = Math.max(from, place.from);
    const end = Math.min(to, place.to);
    if (start < end && isRun(part)) return [{ ...place, dash: part.text.startsWith('-') }];
    return start < end && !isBlank(part) && !isLineEnd(part) && !isHardBreak(part) ? [{ from: start, to: end, dash: false }] : [];
  });
  while (solid[0]?.dash) solid.shift();
  return solid.length ? { from: solid[0]!.from, to: solid.at(-1)!.to } : { from, to: from };
}

/** A part of a paragraph as Markdown that can stand in brackets, written as the file has it, without the directions set inside it. */
export function phraseSource(document: QmdDocument, paragraph: ProseMirrorNode, { from, to }: Range): string {
  const { nodes, texts } = write(document);
  const before = textParts(texts[nodes.indexOf(paragraph)]!, document.visual);
  const after = partsOf(paragraph);
  const kept = align(before.map(keyOf), after.map(keyOf));
  const partners = new Map<Part, Part>();
  const follows = new Map<Part, Part>();
  const read = (parts: Part[]) => {
    pairUp(parts, partners);
    parts.slice(1).forEach((part, i) => follows.set(parts[i]!, part));
  };
  read(before);
  const phrase: Piece[] = [];
  let at = 0;
  after.forEach((part, i) => {
    const start = at;
    at += sizeOf(part);
    if (at <= from || start >= to) return;
    const free = part.protected ? undirected(part.source) : undefined;
    if (free?.bare) {
      const inner = textParts(free.source, document.visual);
      read(inner);
      phrase.push(...inner.map((piece) => ({ ...piece, marks: [...(part.marks ?? []), ...(piece.marks ?? [])], origin: piece })));
    } else if (free) phrase.push({ ...part, text: free.source, source: free.source });
    else if (part.protected || (from <= start && at <= to)) {
      const origin = before[kept[i]!];
      phrase.push(origin ? { ...origin, origin } : { ...part });
    } else for (const text of pieces(part.text.slice(Math.max(0, from - start), to - start))) phrase.push({ ...part, text, source: text });
  });
  const joins = (i: number) => phrase[i]?.origin !== undefined && follows.get(phrase[i]!.origin!) === phrase[i + 1]?.origin && phrase[i + 1] !== undefined;
  phrase.forEach((piece, i) => {
    // An unescaped bracket would close the phrase too soon.
    piece.settled = joins(i - 1) && joins(i) && !/^[[\]]$/.test(piece.text);
    piece.settledFar = piece.settled && joins(i - 2) && joins(i + 1);
  });
  // At the start of a span, Quarto 2 reads a lone `^` as a footnote, and these pairs as an editor's marks.
  return textSource(phrase, partners, '\n', 'phrase').replace(/^(?=\^[^\s[^]*$|\+\+|!!|>>)/, '\\');
}
