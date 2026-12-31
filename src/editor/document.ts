/**
 * The document model. The original text is kept whole beside what the editor shows, and saving
 * copies from it everything that wasn't edited, instead of writing Markdown anew.
 */
import { getSchema, Node, type Extensions } from '@tiptap/core';
import type { Node as ProseMirrorNode, Schema } from '@tiptap/pm/model';
import { scan, shownSource, type Block, type BlockKind } from './blocks';
import { constructDirection, readInline } from './inline';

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
  metadata: 'ltr', code: 'ltr', // `source` is decided line by line in directions.ts.
};

export const extensions: Extensions = [
  Node.create({ name: 'doc', topNode: true, content: '(paragraph | source)*' }),
  Node.create({ name: 'text' }),
  Node.create({
    name: 'paragraph',
    content: '(text | protected)*',
    marks: '',
    whitespace: 'pre',
    // Set by hand or by the file. Null follows the text. A pasted page's own directions aren't the user's choice.
    addAttributes: () => ({
      direction: {
        default: null,
        parseHTML: (element) => /^(?:rtl|ltr)$/.exec(element.getAttribute('data-direction') ?? '')?.[0] ?? null,
        renderHTML: ({ direction }) => (direction ? { 'data-direction': direction as string, dir: direction as string } : {}),
      },
    }),
    // Raw blocks are copied as `pre`, and pasted into prose as text with its line breaks.
    parseHTML: () => [{ tag: 'p' }, { tag: 'pre', preserveWhitespace: 'full' }],
    // `directions` puts the real direction in place of `auto`, which is for text copied elsewhere.
    renderHTML: ({ HTMLAttributes }) => ['p', { 'data-kind': 'paragraph', dir: 'auto', ...HTMLAttributes }, 0],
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
      const dir = constructDirection(source);
      if (dir) return ['bdi', { 'data-protected': '', dir }, source];
      // Formatted text runs the way its paragraph does. A bdi with no `dir` would choose for itself.
      if (/^(?:[*_~]|!?\[(?!\^))/.test(source)) return ['span', { 'data-protected': '' }, source];
      return ['bdi', { 'data-protected': '', dir: 'auto' }, source];
    },
    renderText: ({ node }) => node.attrs.source as string,
  }),
  // A raw block: any other block, as it is written. Nothing parses to it, so pasting can't add one.
  Node.create({
    name: 'source',
    content: 'text*',
    marks: '',
    code: true,
    isolating: true,
    addAttributes: () => ({ kind: { default: 'source' } }),
    renderHTML: ({ node }) => {
      const kind = node.attrs.kind as BlockKind;
      // Not a `pre`: after any block but a `p`, WebKitGTK gives screen readers lines that are off by a character.
      return ['p', { 'data-raw': '', 'data-kind': kind, dir: direction[kind], spellcheck: kind === 'source' ? undefined : 'false' }, 0];
    },
  }),
];

export const isRaw = (node: ProseMirrorNode | null | undefined): boolean => node?.type.name === 'source';

const schema = getSchema(extensions);

/** What a new document starts as. */
export const NEW_DOCUMENT = '---\nformat:\n  typst:\n    citeproc: true\n---\n';

export function parse(source: string): QmdDocument {
  const blocks = scan(source);
  const nodes = blocks.map(({ kind, from, to, wrapped }) => {
    if (kind === 'paragraph') {
      return schema.node('paragraph', { direction: wrapped?.direction ?? null }, inlineNodes(schema, source.slice(wrapped?.from ?? from, wrapped?.to ?? to)));
    }
    const text = source.slice(from, to);
    return schema.node('source', { kind }, schema.text(shownSource(text)));
  });
  // A file with no text yet needs somewhere to type.
  if (blocks.every(({ kind }) => kind === 'metadata')) nodes.push(schema.node('paragraph'));
  return { source, blocks, root: schema.node('doc', null, nodes) };
}

/** What the editor shows for the inside of a paragraph. */
export function inlineNodes(schema: Schema, source: string): ProseMirrorNode[] {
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
  return content;
}
