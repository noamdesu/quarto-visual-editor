/**
 * The source-mapped document. The original text is kept whole; every block records the
 * range it came from, and saving copies those ranges instead of writing Markdown anew.
 */
import { getSchema, Node, type Extensions } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';

/** `source` is everything shown as it is written, because the editor doesn't edit it visually yet. */
export type BlockKind = 'metadata' | 'code' | 'paragraph' | 'source';

export interface QmdDocument {
  /** The file exactly as opened, byte order mark and line endings included. */
  source: string;
  root: ProseMirrorNode;
}

interface Block { kind: BlockKind; from: number; to: number }

const direction: Record<BlockKind, string | undefined> = {
  metadata: 'ltr', code: 'ltr', paragraph: 'auto',
  source: undefined, // Decided line by line in app.css.
};

export const extensions: Extensions = [
  Node.create({ name: 'doc', topNode: true, content: 'block*' }),
  Node.create({ name: 'text' }),
  Node.create({
    name: 'block',
    content: 'text*',
    marks: '',
    whitespace: 'pre',
    // Offsets into QmdDocument.source. The line ending after a block isn't part of it.
    addAttributes: () => ({ kind: { default: 'source' }, from: { default: 0 }, to: { default: 0 } }),
    renderHTML: ({ node }) => {
      const kind = node.attrs.kind as BlockKind;
      return [kind === 'paragraph' ? 'p' : 'pre', { 'data-kind': kind, dir: direction[kind] }, 0];
    },
  }),
];

const schema = getSchema(extensions);

export function parse(source: string): QmdDocument {
  const nodes = scan(source).map((block) =>
    schema.node('block', block, schema.text(source.slice(block.from, block.to))));
  return { source, root: schema.node('doc', null, nodes) };
}

export function serialize({ source, root }: QmdDocument): string {
  let saved = '';
  let at = 0;
  root.forEach(({ attrs: { from, to } }) => {
    saved += source.slice(at, from) + source.slice(from, to);
    at = to;
  });
  return saved + source.slice(at);
}

interface Line { text: string; from: number; to: number }

function splitLines(source: string): Line[] {
  const lines: Line[] = [];
  // A byte order mark belongs to the file, not to its first line.
  const pattern = /([^\r\n]*)(\r\n|\n|\r|$)/g;
  pattern.lastIndex = source.startsWith('\ufeff') ? 1 : 0;
  while (pattern.lastIndex < source.length) {
    const from = pattern.lastIndex;
    const text = pattern.exec(source)![1]!;
    lines.push({ text, from, to: from + text.length });
  }
  return lines;
}

const BLANK = /^[ \t]*$/;
// No two alternatives may match the same text: a long line would take exponential time.
const LIST_MARKER = String.raw`(?:[-*+]|\(?(?:\d+|[A-Za-z]|[ivxlcdmIVXLCDM]{2,}|#|@[\w-]*)[.)])`;
/** A fence may sit inside a list item or a quote. */
const CODE_OPEN = new RegExp(String.raw`^((?:[ \t>]|${LIST_MARKER}(?=[ \t]))*)(\x60{3,}(?=[^\x60]*$)|~{3,})`);
const DIV_OPEN = /^ {0,3}:{3,}[ \t]*[^\s:]/;
const DIV_CLOSE = /^ {0,3}:{3,}[ \t]*$/;
/** Constructs whose content is not Markdown and may hold blank lines, with what ends each. */
const VERBATIM_OPEN = /^ {0,3}(?:<(script|style|pre|textarea)\b|\\begin\{([^}]+)\})/i;
/** The line of dashes that sets a table's columns, or that frames a multiline table. */
const TABLE_COLUMNS = /^ {0,3}-{2,}(?: +-{2,})+ *$/;
const TABLE_FRAME = /^ {0,3}-{2,}(?: +-{2,})* *$/;
/** A first line that starts, or may start, something other than a plain paragraph. */
const NOT_PARAGRAPH = new RegExp(
  String.raw`^(?:[ \t>|<:]|#{1,6}(?:[ \t]|$)|${LIST_MARKER}(?:[ \t]|$)|\$\$|!\[|\{\{<|\[[^\]]+\]:|\\begin\{)`);
/** Rules, setext underlines and table borders. */
const RULED = /^[-=|+:*_ \t]{2,}$/;
const DEFINITION = /^ {0,3}[:~][ \t]/;

/** Finds the blocks in order. Whatever lies between two of them is blank. */
function scan(source: string): Block[] {
  const lines = splitLines(source);
  const text = (i: number) => lines[i]!.text;
  const blank = (i: number) => i >= lines.length || BLANK.test(text(i));
  const find = (from: number, test: (line: string) => boolean) => {
    for (let i = from; i < lines.length; i += 1) if (test(text(i))) return i;
    return -1;
  };

  // Each of these returns the last line of the construct that opens on line `i`, or -1.

  function codeEnd(i: number): number {
    const [, prefix, fence] = CODE_OPEN.exec(text(i)) ?? [];
    if (prefix === undefined || fence === undefined) return -1;
    const nested = !/^ {0,3}$/.test(prefix);
    const close = new RegExp(`^${nested ? '[ \\t>]*' : ' {0,3}'}${fence[0]}{${fence.length},}[ \\t]*$`);
    const end = find(i + 1, (line) => close.test(line));
    // Inside a list, a fence with no end is too doubtful to claim the rest of the file.
    return end === -1 && prefix === '' ? lines.length - 1 : end;
  }

  /** A comment may open anywhere in a line. This is only for one that runs past its own line. */
  function commentEnd(i: number): number {
    const open = (line: string) => line.lastIndexOf('<!--') > line.lastIndexOf('-->');
    if (!open(text(i))) return -1;
    return find(i + 1, (line) => line.includes('-->') && !open(line));
  }

  function divEnd(i: number): number {
    if (!DIV_OPEN.test(text(i))) return -1;
    let depth = 0;
    for (let at = i; at < lines.length; at += 1) {
      const skip = Math.max(codeEnd(at), commentEnd(at), verbatimEnd(at));
      if (DIV_OPEN.test(text(at))) depth += 1;
      else if (DIV_CLOSE.test(text(at)) && (depth -= 1) === 0) return at;
      if (skip !== -1) at = skip;
    }
    return lines.length - 1;
  }

  function verbatimEnd(i: number): number {
    const [, tag, environment] = VERBATIM_OPEN.exec(text(i)) ?? [];
    if (tag) return find(i, (line) => line.toLowerCase().includes(`</${tag.toLowerCase()}`));
    if (environment) return find(i, (line) => line.includes(`\\end{${environment}}`));
    return -1;
  }

  /** A table framed by lines of dashes, whose rows may be separated by blank lines. */
  function tableEnd(i: number): number {
    if (!TABLE_FRAME.test(text(i)) || blank(i + 1)) return -1;
    let columns = i;
    while (!blank(columns) && !TABLE_COLUMNS.test(text(columns))) columns += 1;
    if (blank(columns)) return -1;
    for (let at = columns + 1; at < lines.length; at += 1) {
      if (TABLE_FRAME.test(text(at)) && blank(at + 1)) return at;
    }
    return -1;
  }

  /** The block that starts on line `i`, if it has a definite end of its own. */
  function delimited(i: number): [BlockKind, number] | undefined {
    if (i === 0 && /^---[ \t]*$/.test(text(0)) && !blank(1)) {
      const end = find(1, (line) => /^(?:---|\.\.\.)[ \t]*$/.test(line));
      if (end !== -1) return ['metadata', end];
    }
    const code = codeEnd(i);
    if (code !== -1) return [/^[`~]/.test(text(i)) ? 'code' : 'source', code];
    const end = Math.max(divEnd(i), verbatimEnd(i), tableEnd(i));
    return end === -1 ? undefined : ['source', end];
  }

  const blocks: Block[] = [];
  const add = (kind: BlockKind, first: number, last: number) =>
    blocks.push({ kind, from: lines[first]!.from, to: lines[last]!.to });
  for (let i = 0; i < lines.length; i += 1) {
    if (blank(i)) continue;
    const found = delimited(i);
    if (found) {
      add(found[0], i, found[1]);
      i = found[1];
      continue;
    }
    const first = i;
    let commented = false;
    for (;;) {
      const comment = commentEnd(i);
      if (comment !== -1) {
        commented = true;
        i = comment;
      }
      if (blank(i + 1) || codeEnd(i + 1) !== -1 || DIV_OPEN.test(text(i + 1))) break;
      i += 1;
    }
    const run = lines.slice(first, i + 1).map((line) => line.text);
    const plain = !commented && !NOT_PARAGRAPH.test(run[0]!) && !run.some((line) => RULED.test(line) || DEFINITION.test(line));
    add(plain ? 'paragraph' : 'source', first, i);
  }
  return blocks;
}
