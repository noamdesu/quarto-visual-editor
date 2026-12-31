/** How raw blocks are marked. */
import { Extension } from '@tiptap/core';
import { DOMSerializer, type Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Plugin } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { BlockKind } from './blocks';
import { decorationsFrom } from './decorations';
import { isRaw } from './document';
import { warnings } from './warnings';

const LABELS: Partial<Record<BlockKind, string>> = {
  metadata: 'Raw block: front matter', code: 'Raw block: code', source: 'Raw block: Markdown',
};

function decorate(doc: ProseMirrorNode): DecorationSet {
  const broken = new Map(warnings(doc).map(({ at, message }) => [at, message]));
  const list: Decoration[] = [];
  doc.forEach((node, at) => {
    if (!isRaw(node)) return;
    const label = LABELS[node.attrs.kind as BlockKind]!;
    const warning = broken.get(at);
    list.push(Decoration.node(at, at + node.nodeSize, {
      role: 'group', 'data-label': label, 'aria-label': warning ? `${label}. Warning: ${warning}` : label,
      ...(warning && { 'data-warning': warning }),
    }));
  });
  return DecorationSet.create(doc, list);
}

export const rawBlocks = Extension.create({
  name: 'rawBlocks',
  addProseMirrorPlugins() {
    // Copied as `pre`, so that its line breaks survive in other apps.
    const { nodes, marks } = DOMSerializer.fromSchema(this.editor.schema);
    const clipboardSerializer = new DOMSerializer({ ...nodes, source: () => ['pre', 0] }, marks);
    return [decorationsFrom('raw', decorate), new Plugin({ props: { clipboardSerializer } })];
  },
});
