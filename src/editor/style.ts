/** Makes paragraphs headings of a level, and headings paragraphs. */
import { closeHistory } from '@tiptap/pm/history';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import type { EditorState, Transaction } from '@tiptap/pm/state';
import type { Transform } from '@tiptap/pm/transform';
import { isText } from './document';
import { isHardBreakSource, oneLine } from './inline';
import { blocksIn } from './override';

const levelOf = (node: ProseMirrorNode): number => (node.type.name === 'heading' ? node.attrs.level as number : 0);

/** A heading ends with its line, so the line breaks of a paragraph that becomes one turn into spaces. True when there were any. */
export function joinLines(tr: Transform, at: number): boolean {
  const places: { from: number; to: number; put: ProseMirrorNode }[] = [];
  const { schema } = tr.doc.type;
  tr.doc.nodeAt(at)!.forEach((node, offset) => {
    const from = at + 1 + offset;
    const space = schema.text(' ', node.marks);
    if (node.isText) for (const { 0: found, index } of node.text!.matchAll(/[ \t]*[\r\n]+[ \t]*/g)) places.push({ from: from + index, to: from + index + found.length, put: space });
    else {
      const source = node.attrs.source as string;
      if (/[\r\n]/.test(source)) places.push({ from, to: from + 1, put: isHardBreakSource(source) ? space : node.type.create({ source: oneLine(source) }, null, node.marks) });
    }
  });
  for (const { from, to, put } of places.reverse()) tr.replaceWith(from, to, put);
  return places.length > 0;
}

export function setLevelAt(tr: Transform, at: number, level: number): void {
  const { attrs, type: { schema } } = tr.doc.nodeAt(at)!;
  if (!level) tr.setNodeMarkup(at, schema.nodes.paragraph, { direction: attrs.direction });
  else {
    tr.setNodeMarkup(at, schema.nodes.heading, { ...attrs, level });
    joinLines(tr, at);
  }
}

/** Returns why it can't be done, if it can't. Level 0 is a paragraph. */
export function setLevel(state: EditorState, level: number): Transaction | string {
  const blocks = blocksIn(state.selection, state.doc).filter(({ node }) => isText(node));
  if (!blocks.length) return 'Only paragraphs and headings have a style';
  // A step of its own for undo, whatever was typed just before.
  const tr = closeHistory(state.tr);
  // From the end, so that the places before stay where they are.
  for (const { node, at } of blocks.reverse()) if (levelOf(node) !== level) setLevelAt(tr, at, level);
  return tr;
}

/** The level of what is selected, 0 for a paragraph, or undefined when its parts differ or have none. */
export function levelAt(state: EditorState): number | undefined {
  const levels = new Set(blocksIn(state.selection, state.doc).map(({ node }) => (isText(node) ? levelOf(node) : undefined)));
  return levels.size === 1 ? [...levels][0] : undefined;
}
