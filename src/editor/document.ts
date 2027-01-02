/**
 * The document model. The original text is kept whole beside what the editor shows, and saving
 * copies from it everything that wasn't edited, instead of writing Markdown anew.
 */
import { getSchema, Mark, Node, type Extensions } from '@tiptap/core';
import type { Node as ProseMirrorNode, Schema } from '@tiptap/pm/model';
import { isTextKind, scan, shownSource, type Block, type BlockKind } from './blocks';
import { explicitDirection } from './direction';
import { isAttributes } from './heading';
import { constructDirection, readInline, type MarkName, type Part } from './inline';
import { VISUAL, type Visual } from './visual';

export { serialize } from './save';

export interface QmdDocument {
  /** The file exactly as opened, byte order mark and line endings included. */
  source: string;
  /** Where the blocks of `source` are. */
  blocks: readonly Block[];
  /** Which constructs `root` shows as formatted text. */
  visual: Visual;
  /** What the editor shows. This is the part that changes. */
  root: ProseMirrorNode;
}

const direction: Partial<Record<BlockKind, string>> = {
  metadata: 'ltr', code: 'ltr', // `source` is decided line by line in directions.ts.
};

/** How new formatting is written. */
const DELIMITERS: Record<MarkName, string> = { strong: '**', emphasis: '*', strikeout: '~~', superscript: '^', subscript: '~' };

/** Set by hand or by the file. Null follows the text. A pasted page's own directions aren't the writer's choice. */
const DIRECTION = {
  default: null,
  parseHTML: (element: HTMLElement) => /^(?:rtl|ltr)$/.exec(element.getAttribute('data-direction') ?? '')?.[0] ?? null,
  renderHTML: ({ direction }: Record<string, unknown>) => (direction ? { 'data-direction': direction, dir: direction } : {}),
};

const BLOCKS = '(paragraph | heading | source | quote | list)*';

export const extensions: Extensions = [
  Node.create({ name: 'doc', topNode: true, content: BLOCKS }),
  Node.create({ name: 'text' }),
  Node.create({
    name: 'paragraph',
    content: '(text | protected)*',
    marks: '_',
    whitespace: 'pre',
    addAttributes: () => ({
      direction: DIRECTION,
      // Those of the heading it was. They aren't saved, and count again once it is turned back.
      attributes: { default: '', rendered: false },
    }),
    // Raw blocks are copied as `pre`, and pasted into prose as text with its line breaks.
    parseHTML: () => [{ tag: 'p' }, { tag: 'pre', preserveWhitespace: 'full' }],
    // `directions` puts the real direction in place of `auto`, which is for text copied elsewhere.
    renderHTML: ({ HTMLAttributes }) => ['p', { 'data-kind': 'paragraph', dir: 'auto', ...HTMLAttributes }, 0],
  }),
  Node.create({
    name: 'heading',
    content: '(text | protected)*',
    marks: '_',
    whitespace: 'pre',
    // Pasted over an empty paragraph, it stays a heading.
    defining: true,
    addAttributes: () => ({
      level: { default: 1, rendered: false },
      direction: DIRECTION,
      // As in the file, a direction included. `direction` is the one that counts.
      attributes: {
        default: '',
        rendered: false,
        parseHTML: (element) => [element.getAttribute('data-attributes') ?? ''].find(isAttributes) ?? '',
      },
    }),
    parseHTML: () => [1, 2, 3, 4, 5, 6].map((level) => ({ tag: `h${level}`, attrs: { level } })),
    // Not an `h1`: after any block but a `p`, WebKitGTK gives screen readers lines that are off by a character.
    renderHTML: ({ node, HTMLAttributes }) =>
      ['p', { 'data-kind': 'heading', role: 'heading', 'aria-level': node.attrs.level as number, dir: 'auto', ...HTMLAttributes }, 0],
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
  // Blocks that hold others. Nothing parses to them yet, so pasting can't add one.
  Node.create({ name: 'quote', content: BLOCKS, renderHTML: () => ['blockquote', 0] }),
  Node.create({
    name: 'list',
    content: 'item+',
    addAttributes: () => ({ start: { default: null, rendered: false } }),
    renderHTML: ({ node }) => (node.attrs.start === null ? ['ul', 0] : ['ol', { start: node.attrs.start as number }, 0]),
  }),
  Node.create({ name: 'item', content: BLOCKS, renderHTML: () => ['li', 0] }),
  // Nothing parses to these either.
  ...Object.entries({ strong: 'strong', emphasis: 'em', strikeout: 's', superscript: 'sup', subscript: 'sub' } satisfies Record<MarkName, string>)
    .map(([name, tag]) => Mark.create({
      name,
      // What the file has around it. New text in it gets the same.
      addAttributes: () => ({ delimiter: { default: DELIMITERS[name as MarkName], rendered: false } }),
      renderHTML: () => [tag, 0],
    })),
];

/** Whether a block holds text that is edited as such: a paragraph or a heading. */
export const holdsText = (node: ProseMirrorNode | null | undefined): boolean => isTextKind(node?.type.name);
export const isRaw = (node: ProseMirrorNode | null | undefined): boolean => node?.type.name === 'source';

const schema = getSchema(extensions);

/** What a new document starts as. */
export const NEW_DOCUMENT = '---\nformat:\n  typst:\n    citeproc: true\n---\n';

export function parse(source: string, visual: Visual = VISUAL): QmdDocument {
  const blocks = scan(source, visual);
  return { source, blocks, visual, root: schema.node('doc', null, nodesOf(source, blocks, visual)) };
}

function nodesOf(source: string, blocks: readonly Block[], visual: Visual): ProseMirrorNode[] {
  const nodes = blocks.map((block) => nodeOf(source, block, visual));
  // A file or a block with no text yet needs somewhere to type.
  if (blocks.every(({ kind }) => kind === 'metadata')) nodes.push(schema.node('paragraph'));
  return nodes;
}

function nodeOf(source: string, { kind, from, to, wrapped, heading, inside, items }: Block, visual: Visual): ProseMirrorNode {
  const text = source.slice(from, to);
  if (kind === 'paragraph') {
    return schema.node('paragraph', { direction: wrapped?.direction ?? null }, inlineNodes(schema, wrapped ? source.slice(wrapped.from, wrapped.to) : text, visual));
  }
  if (heading) {
    const { level, attributes } = heading;
    return schema.node('heading', { level, attributes, direction: explicitDirection(attributes) }, inlineNodes(schema, source.slice(heading.from, heading.to), visual));
  }
  if (inside) return schema.node(kind, null, nodesOf(inside.source, inside.blocks, visual));
  if (items) {
    const start = /^ *(\d+)/.exec(text)?.[1];
    return schema.node('list', { start: start === undefined ? null : Number(start) }, items.map((item) => nodeOf(source, item, visual)));
  }
  return schema.node('source', { kind }, schema.text(shownSource(text)));
}

/** What the editor shows for the inside of a paragraph. */
export function inlineNodes(schema: Schema, source: string, visual: Visual): ProseMirrorNode[] {
  const content: ProseMirrorNode[] = [];
  let text = '';
  let around: Part['marks'];
  const marks = () => around?.map(({ name, delimiter }) => schema.mark(name, { delimiter }));
  const flush = () => {
    if (text) content.push(schema.text(text, marks()));
    text = '';
  };
  for (const part of readInline(source, visual)) {
    if (part.delimiter || part.protected) flush();
    if (part.delimiter) continue;
    around = part.marks;
    if (part.protected) content.push(schema.node('protected', { source: part.source }, undefined, marks()));
    else text += part.text;
  }
  flush();
  return content;
}
