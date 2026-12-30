/**
 * The document model. The original text is kept whole beside what the editor shows, and saving
 * copies from it everything that wasn't edited, instead of writing Markdown anew.
 */
import { getSchema, Node, type Extensions } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { scan, type Block, type BlockKind } from './blocks';
import { readInline } from './inline';

export { serialize } from './save';

export interface QmdDocument {
  /** The file exactly as opened, byte order mark and line endings included. */
  source: string;
  /** Where the blocks of `source` are. */
  blocks: readonly Block[];
  /** What the editor shows. This is the part that changes. */
  root: ProseMirrorNode;
}

const direction: Partial<Record<BlockKind, string>> = {
  metadata: 'ltr', code: 'ltr', // `source` is decided line by line in app.css.
};

export const extensions: Extensions = [
  Node.create({ name: 'doc', topNode: true, content: '(paragraph | source)*' }),
  Node.create({ name: 'text' }),
  Node.create({
    name: 'paragraph',
    content: '(text | protected)*',
    marks: '',
    whitespace: 'pre',
    parseHTML: () => [{ tag: 'p' }],
    renderHTML: () => ['p', { 'data-kind': 'paragraph', dir: 'auto' }, 0],
  }),
  // A construct inside a paragraph that isn't edited visually yet. It moves and goes as one piece.
  Node.create({
    name: 'protected',
    inline: true,
    atom: true,
    addAttributes: () => ({ source: { default: '', rendered: false } }),
    parseHTML: () => [{ tag: '[data-protected]', getAttrs: (element) => ({ source: element.textContent }) }],
    renderHTML: ({ node }) => {
      const source = node.attrs.source as string;
      // The paragraph's `dir="auto"` skips a bdi, and looks inside a span.
      if (/^(?:[*_~]|!?\[(?!-?@))/.test(source)) return ['span', { 'data-protected': '' }, source];
      return ['bdi', { 'data-protected': '', dir: /^[`$\\<&{]/.test(source) ? 'ltr' : 'auto' }, source];
    },
    renderText: ({ node }) => node.attrs.source as string,
  }),
  // Any other block, as it is written. Nothing parses to it, so pasting can't add one.
  Node.create({
    name: 'source',
    atom: true,
    addAttributes: () => ({ kind: { default: 'source' }, text: { default: '' } }),
    renderHTML: ({ node }) => {
      const kind = node.attrs.kind as BlockKind;
      return ['pre', { 'data-kind': kind, dir: direction[kind] }, node.attrs.text as string];
    },
    renderText: ({ node }) => node.attrs.text as string,
  }),
];

const schema = getSchema(extensions);

export function parse(source: string): QmdDocument {
  const blocks = scan(source);
  const nodes = blocks.map(({ kind, from, to }) => {
    const text = source.slice(from, to);
    return kind === 'paragraph' ? paragraph(text) : schema.node('source', { kind, text });
  });
  // An empty file needs somewhere to type.
  return { source, blocks, root: schema.node('doc', null, nodes.length ? nodes : [schema.node('paragraph')]) };
}

function paragraph(source: string): ProseMirrorNode {
  const content: ProseMirrorNode[] = [];
  let text = '';
  const flush = () => {
    if (text) content.push(schema.text(text));
    text = '';
  };
  for (const part of readInline(source)) {
    if (!part.protected) {
      text += part.text;
      continue;
    }
    flush();
    content.push(schema.node('protected', { source: part.source }));
  }
  flush();
  return schema.node('paragraph', null, content);
}
