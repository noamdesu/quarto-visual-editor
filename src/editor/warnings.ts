/** Finds what is broken in the raw blocks of a document. */
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { LineCounter, parseDocument, visit } from 'yaml';
import { scan, type Unclosed } from './blocks';
import { isRaw } from './document';

export interface Warning {
  /** The position of the raw block in the document. */
  at: number;
  message: string;
}

const UNCLOSED: Record<Unclosed, string> = {
  metadata: 'The front matter is never closed. End it with a line of ---',
  code: 'This code block is never closed, so everything after it belongs to it',
  div: 'This ::: block is never closed, so everything after it belongs to it',
};

const DOTS = 'The front matter ends with ... but Quarto 2 accepts only a line of ---';

/** Quarto 2 allows a key to appear twice. The other rules are YAML's own. */
function yamlProblem(metadata: string): string | undefined {
  const lines = new LineCounter();
  const [first, ...rest] = metadata.split('\n');
  // The opening line stays as an empty one, so that lines count from the top of the file.
  const yaml = [first!.replace(/[^]/g, ' '), ...rest.slice(0, -1)].join('\n');
  const document = parseDocument(yaml, { lineCounter: lines, prettyErrors: false, uniqueKeys: false });
  let error = document.errors[0] && { at: document.errors[0].pos[0], message: document.errors[0].message };
  visit(document, {
    Alias(_, alias) {
      if (!alias.resolve(document)) error ??= { at: alias.range![0], message: `nothing is named &${alias.source}` };
    },
  });
  if (error) return `The front matter is not valid YAML, near line ${lines.linePos(error.at).line}: ${error.message}`;
  return rest.at(-1)!.startsWith('...') ? DOTS : undefined;
}

/** What stands before a raw block and bears on how it is read: nothing at the start of the file, or the list item it may be in. */
function contextOf(root: ProseMirrorNode, index: number): string {
  if (index === 0) return '';
  let context = '\n';
  for (let i = index; /^[ \t]/.test(root.child(i).textContent) && isRaw(root.maybeChild(i - 1)); i -= 1) {
    context = `${root.child(i - 1).textContent}\n\n${context}`;
  }
  return context;
}

/** Nodes never change, so a block is read again only when its context does. */
const known = new WeakMap<ProseMirrorNode, { context: string; message: string | undefined }>();
function problem(raw: ProseMirrorNode, context: string): string | undefined {
  const last = known.get(raw);
  if (last?.context === context) return last.message;
  const text = context + raw.textContent;
  const blocks = scan(text).filter(({ from }) => from >= context.length);
  const unclosed = blocks.find((block) => block.unclosed)?.unclosed;
  const message = unclosed ? UNCLOSED[unclosed]
    : blocks[0]?.kind === 'metadata' ? yamlProblem(text.slice(blocks[0].from, blocks[0].to)) : undefined;
  known.set(raw, { context, message });
  return message;
}

export function warnings(root: ProseMirrorNode): Warning[] {
  const list: Warning[] = [];
  root.forEach((node, at, index) => {
    const message = isRaw(node) ? problem(node, contextOf(root, index)) : undefined;
    if (message) list.push({ at, message });
  });
  return list;
}

/** What is wrong with the front matter, if the document starts with any. */
export function frontMatterProblem(root: ProseMirrorNode): string | undefined {
  const first = root.firstChild;
  const message = first && isRaw(first) ? problem(first, '') : undefined;
  return message === UNCLOSED.metadata || first?.attrs.kind === 'metadata' ? message : undefined;
}
