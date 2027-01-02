/** Sets the direction of what is selected by hand, with the least markup in the file. */
import { closeHistory } from '@tiptap/pm/history';
import { Fragment, type Node as ProseMirrorNode } from '@tiptap/pm/model';
import { NodeSelection, TextSelection, type EditorState, type Selection, type Transaction } from '@tiptap/pm/state';
import { align } from './align';
import { splitCode } from './blocks';
import type { BlockDirection, Direction } from './direction';
import { covers, directRaw, NOT_PARAGRAPHS } from './divs';
import { inlineNodes, isRaw, type QmdDocument } from './document';
import { constructDirection, redirected } from './inline';
import { phraseSource, trimmed, type Range } from './save';

interface Selected { node: ProseMirrorNode; at: number; from: number; to: number }

/** The blocks a selection covers, and which part of each. One it only touches the edge of isn't covered. */
export function blocksIn(selection: Selection, doc: ProseMirrorNode): Selected[] {
  const list: Selected[] = [];
  doc.forEach((node, at) => {
    const start = at + 1;
    const end = start + node.content.size;
    if (!covers(selection, { from: start, to: end })) return;
    list.push({ node, at, from: Math.max(selection.from, start) - start, to: Math.min(selection.to, end) - start });
  });
  return list;
}

/** The selected phrase, if the selection is only a part of one paragraph. */
function phraseIn(state: EditorState): (Range & { node: ProseMirrorNode; start: number }) | undefined {
  const { selection } = state;
  const { $from, $to, empty } = selection;
  if (empty || !$from.sameParent($to) || $from.parent.type.name !== 'paragraph') return undefined;
  const node = $from.parent;
  const place = trimmed(node, { from: $from.parentOffset, to: $to.parentOffset });
  const whole = trimmed(node, { from: 0, to: node.content.size });
  if (!(selection instanceof NodeSelection) && place.from <= whole.from && place.to >= whole.to) return undefined;
  return { ...place, node, start: $from.start() };
}

/** The construct a phrase consists of, if it is just one. */
const loneConstruct = ({ node, from, to }: Range & { node: ProseMirrorNode }) => {
  const found = to === from + 1 ? node.childAfter(from) : null;
  return found?.node?.type.name === 'protected' && found.offset === from ? found.node.attrs.source as string : undefined;
};

function setPhrase(tr: Transaction, state: EditorState, opened: QmdDocument, phrase: NonNullable<ReturnType<typeof phraseIn>>, direction: BlockDirection): void {
  const { node, start, from, to } = phrase;
  const { schema } = state;
  const put = (at: Range, content: ProseMirrorNode[]) => {
    const fragment = Fragment.from(content);
    tr.replaceWith(start + at.from, start + at.to, fragment);
    return fragment.size;
  };
  const construct = (source: string) => schema.node('protected', { source });
  const shownAs = ({ source, bare }: { source: string; bare: boolean }) => (bare ? inlineNodes(schema, source, opened.visual) : [construct(source)]);
  const alone = loneConstruct(phrase);
  const changed = alone === undefined ? undefined : redirected(alone, direction);
  let size = to - from;
  if (changed) size = put(phrase, shownAs(changed));
  else if (direction !== 'auto') {
    if (from === to) return;
    const source = phraseSource({ ...opened, root: state.doc }, node, phrase);
    size = put(phrase, [construct(`[${source}]{dir="${direction}"}`)]);
  } else {
    const directed: { at: number; inside: ProseMirrorNode[] }[] = [];
    node.forEach((child, at) => {
      const free = at >= from && at < to && child.type.name === 'protected' ? redirected(child.attrs.source as string, 'auto') : undefined;
      if (free) directed.push({ at, inside: shownAs(free) });
    });
    for (const { at, inside } of directed.reverse()) size += put({ from: at, to: at + 1 }, inside) - 1;
  }
  if (!tr.docChanged) return;
  const only = size === 1 && tr.doc.nodeAt(start + from)?.type.name === 'protected';
  tr.setSelection(only ? NodeSelection.create(tr.doc, start + from) : TextSelection.create(tr.doc, start + from, start + from + size));
}

/** Changes only what differs in the lines of a raw block, so that the selection stays with its text. */
function replaceLines(tr: Transaction, { node, at }: Selected, text: string): void {
  const lines = (whole: string) => whole.split(/(?<=\n)/);
  const before = lines(node.textContent);
  const after = lines(text);
  const kept = align(before, after);
  const starts = before.reduce<number[]>((list, line) => [...list, list.at(-1)! + line.length], [0]);
  const start = at + 1; // Nothing before the block has changed yet.
  let end = before.length;
  for (let i = after.length; i >= 0;) {
    let first = i;
    while (first > 0 && kept[first - 1] === -1) first -= 1;
    const from = first > 0 ? kept[first - 1]! + 1 : 0;
    if (first < i || from < end) {
      const put = after.slice(first, i).join('');
      const old = before.slice(from, end).join('');
      let same = 0;
      while (same < put.length && put[same] === old[same]) same += 1;
      let tail = 0;
      while (tail < Math.min(put.length, old.length) - same && put.at(-1 - tail) === old.at(-1 - tail)) tail += 1;
      const text = put.slice(same, put.length - tail);
      // Not `insertText`, which gives up a selection that ends where the text does.
      tr.replaceWith(start + starts[from]! + same, start + starts[end]! - tail, text ? tr.doc.type.schema.text(text) : []);
    }
    end = from - 1;
    i = first - 1;
  }
}

/** Returns why it can't be done, if it can't. */
export function setDirection(state: EditorState, opened: QmdDocument, direction: BlockDirection): Transaction | string {
  const { selection, doc } = state;
  // A step of its own for undo, whatever was typed just before.
  const tr = closeHistory(state.tr);
  const phrase = phraseIn(state);
  if (phrase) {
    setPhrase(tr, state, opened, phrase, direction);
    return tr;
  }
  const selected = blocksIn(selection, doc);
  const refusals: string[] = [];
  // From the end, so that the places before stay where they are.
  for (const block of selected.reverse()) {
    if (!isRaw(block.node)) {
      const value = direction === 'auto' ? null : direction;
      if (block.node.attrs.direction !== value) tr.setNodeAttribute(block.at, 'direction', value);
      continue;
    }
    const result = directRaw(block.node.textContent, block, direction);
    if (typeof result === 'string') refusals.push(result);
    else if (result.text !== block.node.textContent) replaceLines(tr, block, result.text);
  }
  if (!tr.docChanged && refusals.length) return refusals.find((reason) => reason !== NOT_PARAGRAPHS) ?? NOT_PARAGRAPHS;
  return tr;
}

/** The direction set on what is selected, or undefined when its parts differ. */
export function directionSet(state: EditorState): BlockDirection | undefined {
  const phrase = phraseIn(state);
  if (phrase) {
    const alone = loneConstruct(phrase);
    const direction = alone !== undefined && redirected(alone, 'auto') ? constructDirection(alone) : null;
    return direction ?? 'auto';
  }
  const found = new Set(blocksIn(state.selection, state.doc).flatMap(({ node, from, to }): (Direction | null)[] => {
    if (!isRaw(node)) return [node.attrs.direction as Direction | null];
    const lines = splitCode(node.textContent).prose.filter((line) => covers({ from, to }, line));
    const text = lines.filter((line) => !line.fence && line.text.trim());
    return text.length ? text.map(({ container }) => container) : [null];
  }));
  return found.size > 1 ? undefined : [...found][0] ?? 'auto';
}
