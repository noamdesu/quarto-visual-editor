/** How raw blocks are marked, and which way the text inside them runs. */
import { Extension } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { splitCode, type BlockKind, type Line } from './blocks';
import { isRaw } from './document';
import { isCitation, isCode, readInline } from './inline';
import { warnings } from './warnings';

const LABELS: Partial<Record<BlockKind, string>> = {
  metadata: 'Raw block: front matter', code: 'Raw block: code', source: 'Raw block: Markdown',
};

interface Range { from: number; to: number; dir: 'ltr' | 'auto' }

/** Lines that follow each other with no blank one between them. A construct may run over several. */
function paragraphs(lines: Line[]): Line[][] {
  const groups: Line[][] = [];
  for (const line of lines) {
    if (!line.text.trim()) continue;
    if (groups.at(-1)?.at(-1)!.to === line.from - 1) groups.at(-1)!.push(line);
    else groups.push([line]);
  }
  return groups;
}

/** Nodes never change, so an untouched block is read once. */
const known = new WeakMap<ProseMirrorNode, Range[]>();
/** The code, math and citations in a block that also holds prose. None of them decides the direction of its line. */
function isolates(raw: ProseMirrorNode): Range[] {
  let ranges = known.get(raw);
  if (!ranges) {
    const { prose, code } = splitCode(raw.textContent);
    ranges = code.map(({ from, to }) => ({ from, to, dir: 'ltr' }));
    for (const lines of paragraphs(prose)) {
      let at = lines[0]!.from;
      for (const { source, protected: construct } of readInline(lines.map(({ text }) => text).join('\n'))) {
        const end = at + source.length;
        const dir = !construct ? undefined : isCode(source) ? 'ltr' : isCitation(source) ? 'auto' : undefined;
        // An isolate can't hold a line break, so each line of a construct gets its own.
        if (dir) for (const line of lines) ranges.push({ from: Math.max(at, line.from), to: Math.min(end, line.to), dir });
        at = end;
      }
    }
    ranges = ranges.filter(({ from, to }) => from < to);
    known.set(raw, ranges);
  }
  return ranges;
}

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
    if (node.attrs.kind !== 'source') return; // The whole block is code, and runs left to right.
    for (const { from, to, dir } of isolates(node)) list.push(Decoration.inline(at + 1 + from, at + 1 + to, { nodeName: 'bdi', dir }));
  });
  return DecorationSet.create(doc, list);
}

interface Marks { set: DecorationSet; stale: boolean }
const key = new PluginKey<Marks>('raw');

export const rawBlocks = Extension.create({
  name: 'rawBlocks',
  addProseMirrorPlugins: () => [new Plugin<Marks>({
    key,
    state: {
      init: (_, { doc }) => ({ set: decorate(doc), stale: false }),
      apply(transaction, marks) {
        // Changing the elements around a composition would break it off. They wait for what comes after it.
        if (transaction.getMeta('composition') !== undefined) return { set: marks.set.map(transaction.mapping, transaction.doc), stale: true };
        return transaction.docChanged || marks.stale ? { set: decorate(transaction.doc), stale: false } : marks;
      },
    },
    props: { decorations: (state) => key.getState(state)?.set },
  })],
});
