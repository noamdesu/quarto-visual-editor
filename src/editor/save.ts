/**
 * Writes the edited document. The original text is the baseline: whatever the edited document
 * still shares with it is copied from it, and only what is new is written as Markdown.
 */
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { align } from './align';
import { shownSource, type Block } from './blocks';
import type { QmdDocument } from './document';
import { isBlank, isLineEnd, paragraphSource, type Piece } from './escape';
import { pieces, readInline, type Part } from './inline';

/** Stands between two paragraphs where parts are compared. No part can contain it. */
const BREAK = '\0break';
/** Direction belongs in markup. These are kept where the file has them and never added. */
const BIDI_CONTROLS = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

const keyOf = (part: Part) => (part.protected ? `\0${part.source}` : part.text);
const keys = new WeakMap<readonly Part[], string>();
/** What a paragraph shows, as one string to compare. */
function joined(parts: readonly Part[]): string {
  let key = keys.get(parts);
  if (key === undefined) keys.set(parts, key = parts.map(keyOf).join(''));
  return key;
}
const lineCount = (gap: string) => gap.match(/\r\n|\n|\r/g)?.length ?? 0;

/** What each paragraph shows. Nodes never change, so an untouched paragraph is read once. */
const shown = new WeakMap<ProseMirrorNode, Part[]>();
function partsOf(paragraph: ProseMirrorNode): Part[] {
  let parts = shown.get(paragraph);
  if (!parts) {
    // Adjoining text nodes are one text, so that a word is never cut in two.
    const list: Part[] = [];
    let text = '';
    const flush = () => {
      for (const piece of pieces(text.replace(/\r\n?/g, '\n'))) list.push({ text: piece, source: piece, protected: false });
      text = '';
    };
    paragraph.forEach((node) => {
      if (node.isText) {
        text += node.text!;
        return;
      }
      flush();
      const source = node.attrs.source as string;
      list.push({ text: source, source, protected: true });
    });
    flush();
    parts = list;
    shown.set(paragraph, parts);
  }
  return parts;
}
const isEmpty = (parts: Part[]) => parts.every((part) => !part.protected && /^[ \t\n]$/.test(part.text));

interface Paragraph { parts: Part[]; from: number; to: number }

/** Remembers how the original's paragraphs read, for as long as the document is open. */
const originals = new WeakMap<readonly Block[], Paragraph[]>();
function paragraphsOf(source: string, blocks: readonly Block[]): Paragraph[] {
  let paragraphs = originals.get(blocks);
  if (!paragraphs) {
    paragraphs = blocks.filter(({ kind }) => kind === 'paragraph')
      .map(({ from, to }) => ({ from, to, parts: readInline(source.slice(from, to)) }));
    originals.set(blocks, paragraphs);
  }
  return paragraphs;
}

export function serialize(document: QmdDocument): string {
  const { source, blocks, root } = document;
  const front = root.firstChild;
  if (front?.attrs.kind !== 'metadata' || blocks[0]?.kind === 'metadata') return withoutNewFrontMatter(document);
  // Front matter that was added goes above everything else, which is written as if it weren't there.
  const rest = withoutNewFrontMatter({ source, blocks, root: root.copy(root.content.cut(front.nodeSize)) });
  if (!front.childCount) return rest;
  const [, mark, body] = /^(\ufeff?)([^]*)$/.exec(rest)!;
  const ending = endingNear(source, 0);
  const written = front.textContent.replace(BIDI_CONTROLS, '').replaceAll('\n', ending);
  return mark + written + ending + (/^[ \t]*(?:[\r\n]|$)/.test(body!) ? '' : ending) + body;
}

function withoutNewFrontMatter({ source, blocks, root }: QmdDocument): string {
  const paragraphs = paragraphsOf(source, blocks);
  const findMoved = movedFrom(paragraphs, root);
  const start = source.startsWith('\ufeff') ? 1 : 0;
  let saved = source.slice(0, start);
  let at = start; // Everything before this is in `saved`.
  let next = 0; // The next original paragraph.
  let child = 0;
  // Other raw blocks are edited but never added or removed, so they divide both documents into the same stretches of paragraphs.
  for (let i = 0; i <= blocks.length; i += 1) {
    const block = blocks[i];
    if (block?.kind === 'paragraph') continue;
    const old: Paragraph[] = [];
    while (paragraphs[next] && (!block || paragraphs[next]!.from < block.from)) old.push(paragraphs[next++]!);
    const now: Part[][] = [];
    for (; child < root.childCount && root.child(child).type.name === 'paragraph'; child += 1) {
      const parts = partsOf(root.child(child));
      if (!isEmpty(parts)) now.push(parts);
    }
    const to = block ? block.from : source.length;
    saved += stretch(source, old, now, findMoved, { from: at, to, after: at > start, before: block !== undefined });
    if (block) {
      const raw = root.maybeChild(child);
      if (!raw || raw.type.name !== 'source') throw new Error('not saved, because a raw block is missing');
      child += 1;
      saved += rawSource(source, block, raw.textContent);
      at = block.to;
    }
  }
  return saved;
}

/** A raw block is written exactly as it was typed. What it keeps of the original has its own line endings and bidi controls. */
function rawSource(source: string, { from, to }: Block, text: string): string {
  const original = source.slice(from, to);
  if (text === shownSource(original)) return original;
  const before = pieces(original);
  const after = pieces(shownSource(text));
  let ending = endingNear(source, from);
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
type FindMoved = (parts: Part[]) => Paragraph | undefined;
function movedFrom(paragraphs: Paragraph[], root: ProseMirrorNode): FindMoved {
  let originals: Map<string, Paragraph> | undefined;
  return (parts) => {
    originals ??= new Map(paragraphs.map((paragraph) => [joined(paragraph.parts), paragraph]));
    const key = joined(parts);
    const original = originals.get(key);
    if (!original?.parts.some(({ source }) => source.search(BIDI_CONTROLS) !== -1)) return original;
    // A copy may not add bidi controls. A paragraph that only moved keeps its own.
    const count = (keys: string[]) => keys.filter((other) => other === key).length;
    const shownNow = root.children.filter((node) => node.type.name === 'paragraph').map((node) => joined(partsOf(node)));
    return count(shownNow) <= count(paragraphs.map((paragraph) => joined(paragraph.parts))) ? original : undefined;
  };
}

/** Where a stretch lies in the source, and whether another block comes `before` its end or `after` its start. */
interface Place { from: number; to: number; after: boolean; before: boolean }

function stretch(source: string, old: Paragraph[], now: Part[][], findMoved: FindMoved, { from, to, after, before }: Place): string {
  const kept = align(old.map(({ parts }) => joined(parts)), now.map(joined));
  if (old.length === now.length && kept.every((index, i) => index === i)) return source.slice(from, to);
  const ending = endingNear(source, from);
  const separator = ending + ending;

  let lead = source.slice(from, old[0]?.from ?? to);
  let trail = old.length ? source.slice(old.at(-1)!.to, to) : '';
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
      if (i > 0) body += last !== -1 ? source.slice(old[index - 1]!.to, old[index]!.from) : separator;
      body += source.slice(old[index]!.from, old[index]!.to);
      last = index;
      i += 1;
      continue;
    }
    // A run of changed paragraphs, against the originals between its unchanged neighbours.
    let end = i;
    while (end < now.length && kept[end] === -1) end += 1;
    const until = end < now.length ? kept[end]! : old.length;
    const replaced = old.slice(last + 1, until);
    if (i > 0) body += replaced.length && last !== -1 ? source.slice(old[last]!.to, replaced[0]!.from) : separator;
    // Moved paragraphs are copied from where they were, and the rest is written between them.
    let first = i;
    let written = 0;
    const write = (upTo: number) => {
      if (first === upTo) return;
      if (written) body += separator;
      body += rewrite(source, replaced, now.slice(first, upTo), ending);
      written += 1;
    };
    for (let j = i; j < end; j += 1) {
      const original = findMoved(now[j]!);
      if (!original) continue;
      write(j);
      if (written) body += separator;
      body += source.slice(original.from, original.to);
      written += 1;
      first = j + 1;
    }
    write(end);
    last = until - 1;
    i = end;
  }
  return lead + body + trail;
}

/** The line ending used just before `at`, or else the first one in the file. */
function endingNear(source: string, at: number): string {
  const before = source.slice(0, at).match(/\r\n|\n|\r/g);
  return before?.at(-1) ?? /\r\n|\n|\r/.exec(source)?.[0] ?? '\n';
}

function rewrite(source: string, old: Paragraph[], now: Part[][], ending: string): string {
  const breakPart: Part = { text: BREAK, source: '', protected: false };
  const flatten = (list: Part[][]) => list.flatMap((parts, i) => (i ? [breakPart, ...parts] : parts));
  const before = flatten(old.map(({ parts }) => parts));
  const after = flatten(now);
  const kept = align(before.map(keyOf), after.map(keyOf));
  // Quotation marks point at each other by their place in their own paragraph.
  const partners = new Map<Part, Part>();
  for (const { parts } of old) for (const part of parts) if (part.pair !== undefined) partners.set(part, parts[part.pair]!);
  const gaps = old.slice(1).map(({ from }, i) => source.slice(old[i]!.to, from));
  const gapAt = new Map<number, string>();
  before.forEach((part, i) => { if (part === breakPart) gapAt.set(i, gaps[gapAt.size]!); });

  const neighbour = (list: Part[], at: number) => (list[at] ? keyOf(list[at]!) : BREAK);
  let written = '';
  let paragraph: Piece[] = [];
  const finish = () => {
    written += paragraphSource(paragraph, partners);
    paragraph = [];
  };
  after.forEach((part, i) => {
    const index = kept[i]!;
    if (part === breakPart) {
      finish();
      written += (index === -1 ? undefined : gapAt.get(index)) ?? ending + ending;
      return;
    }
    const origin = index === -1 ? undefined : before[index];
    if (origin) {
      const same = (step: number) => neighbour(before, index + step) === neighbour(after, i + step);
      const settled = same(-1) && same(1);
      let next = index;
      while (isBlank(before[next])) next += 1;
      const trailing = next > index && (!before[next] || before[next] === breakPart || isLineEnd(before[next]));
      paragraph.push({ ...origin, origin, settled, settledFar: settled && same(-2) && same(2), trailing });
      return;
    }
    const added = part.source.replace(BIDI_CONTROLS, '').replace(/\r\n|\n|\r/g, ending);
    if (added) paragraph.push({ ...part, source: added });
  });
  finish();
  return written;
}
