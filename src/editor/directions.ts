/** Shows each paragraph, and each line of a raw block, in its own direction. Nothing here is part of the document. */
import { Extension } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { splitCode, type ProseLine } from './blocks';
import { explicitDirection, resolveDirection, scriptOf, type Direction, type InlineRun } from './direction';
import { decorationsFrom } from './decorations';
import { isRaw } from './document';
import { constructDirection, isCitation, isCode, isNote, prose, readInline } from './inline';
import { documentDefaults, type Defaults } from './metadata';

function runOf(construct: string): InlineRun {
  if (isCitation(construct)) return { kind: 'citation' };
  if (isNote(construct)) return { kind: 'note' };
  if (/^[`$]/.test(construct)) return { kind: construct.startsWith('$') ? 'math' : 'code' };
  return { kind: 'text', text: prose(construct) };
}

function paragraphAttributes(paragraph: ProseMirrorNode, defaults: Defaults) {
  const runs = paragraph.children.map((node): InlineRun => (node.isText ? { kind: 'text', text: node.text! } : runOf(node.attrs.source as string)));
  // Paragraphs in a div are still raw, so none has a container or a direction of its own.
  const dir = resolveDirection({ own: 'auto', container: null, document: defaults.dir, runs });
  return { dir, 'data-script': scriptOf(runs) ?? defaults.script ?? (dir === 'rtl' ? 'he' : 'la') };
}

/** Offsets into a raw block. */
interface Span { from: number; to: number }
interface Range extends Span { attributes: { nodeName: string; [name: string]: string } }
/** A construct in the prose of a raw block. */
interface Construct extends Span { dir: Direction | 'auto' | null; code: boolean }

/** Lines that follow each other with no blank one between them. A construct may run over several. */
function paragraphs(lines: ProseLine[]): ProseLine[][] {
  const groups: ProseLine[][] = [];
  for (const line of lines) {
    if (!line.text.trim()) continue;
    if (groups.at(-1)?.at(-1)!.to === line.from - 1) groups.at(-1)!.push(line);
    else groups.push([line]);
  }
  return groups;
}

const isolate = ({ from, to }: Span, dir: Direction | 'auto'): Range => ({ from, to, attributes: { nodeName: 'bdi', dir } });
const HEADING_ATTRIBUTES = /\{[^{}]*\}(?=[ \t#]*$)/;

function lineDirection(line: ProseLine, letters: string, constructs: Construct[], document: Direction | null): Direction {
  if (line.fence) return 'ltr';
  const code = constructs.filter((construct) => construct.code);
  const rest = code.reduceRight((text, { from, to }) => text.slice(0, from - line.from) + text.slice(to - line.from), line.text);
  if (code.length && !rest.trim()) return 'ltr';
  const last = line.heading ? HEADING_ATTRIBUTES.exec(line.text) : null;
  // Attributes at the end of a link or a span belong to that.
  const heading = last && !constructs.some(({ from, to }) => from <= line.from + last.index && line.from + last.index < to) ? last : null;
  const text = letters.slice(line.marker, heading?.index);
  return resolveDirection({
    own: (heading && explicitDirection(heading[0])) ?? 'auto', container: line.container, document, runs: [{ kind: 'text', text }],
  });
}

/** The code, math and citations in a block that also holds prose, set apart, and the direction of each of its lines. */
function rawRanges(raw: ProseMirrorNode, document: Direction | null): Range[] {
  const { prose: lines, code } = splitCode(raw.textContent);
  const ranges = code.map((line) => isolate(line, 'ltr'));
  for (const group of paragraphs(lines)) {
    const source = group.map(({ text }) => text).join('\n');
    const start = group[0]!.from;
    const constructs: Construct[] = [];
    let at = start;
    for (const { source: text, protected: construct } of readInline(source)) {
      const end = at + text.length;
      if (construct) constructs.push({ from: at, to: end, dir: constructDirection(text), code: isCode(text) });
      at = end;
    }
    const letters = prose(source);
    for (const line of group) {
      // An isolate can't hold a line break, so each line of a construct gets its own.
      const inside = constructs.filter(({ from, to }) => from < line.to && to > line.from)
        .map((construct) => ({ ...construct, from: Math.max(construct.from, line.from), to: Math.min(construct.to, line.to) }));
      const isolates = inside.flatMap((construct) => (construct.dir ? isolate(construct, construct.dir) : []));
      const dir = lineDirection(line, letters.slice(line.from - start, line.to - start), inside, document);
      // The mark goes on what comes first in the line, around an isolate that starts there.
      const first = isolates[0];
      const to = !first ? line.to : first.from > line.from ? first.from : first.to;
      ranges.push(...isolates, { from: line.from, to, attributes: { nodeName: 'span', 'data-line': dir } });
    }
  }
  return ranges.filter(({ from, to }) => from < to);
}

export const directions = Extension.create<{ projectMetadata: readonly string[] }>({
  name: 'directions',
  addOptions: () => ({ projectMetadata: [] }),
  addProseMirrorPlugins() {
    const { projectMetadata } = this.options;
    let first: ProseMirrorNode | null | undefined;
    let defaults: Defaults = { dir: null, script: null };
    // Nodes never change, so each is read again only when the document's own direction does.
    let ranges = new WeakMap<ProseMirrorNode, Range[]>();
    let attributes = new WeakMap<ProseMirrorNode, ReturnType<typeof paragraphAttributes>>();
    const once = <T>(known: WeakMap<ProseMirrorNode, T>, node: ProseMirrorNode, read: () => T): T => {
      const value = known.get(node) ?? read();
      known.set(node, value);
      return value;
    };
    return [decorationsFrom('directions', (doc) => {
      if (first !== doc.firstChild) {
        first = doc.firstChild;
        const now = documentDefaults(doc, projectMetadata);
        if (now.dir !== defaults.dir || now.script !== defaults.script) [ranges, attributes] = [new WeakMap(), new WeakMap()];
        defaults = now;
      }
      const list: Decoration[] = [];
      doc.forEach((node, at) => {
        if (!isRaw(node)) list.push(Decoration.node(at, at + node.nodeSize, once(attributes, node, () => paragraphAttributes(node, defaults))));
        // Front matter and code run left to right as a whole.
        else if (node.attrs.kind === 'source') {
          for (const range of once(ranges, node, () => rawRanges(node, defaults.dir))) {
            list.push(Decoration.inline(at + 1 + range.from, at + 1 + range.to, range.attributes));
          }
        }
      });
      return DecorationSet.create(doc, list);
    })];
  },
});
