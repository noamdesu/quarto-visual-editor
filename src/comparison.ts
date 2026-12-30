/** Shows where two versions of a document differ, side by side. */
import { Editor } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { align } from './editor/align';
import { shownSource } from './editor/blocks';
import { directions } from './editor/directions';
import { extensions, parse } from './editor/document';
import { rawBlocks } from './editor/raw';
import type { OpenedDocument } from './ipc';

interface Shown {
  /** Each block exactly as it is in the file. */
  sources: string[];
  /** What lies before each block, and at last what follows them all. */
  gaps: string[];
  /** What to know a block by: line endings can't be seen, so they don't make a difference. */
  keys: string[];
  nodes: readonly ProseMirrorNode[];
  elements: HTMLElement[];
}

/** Drawn by the editor itself, so that every direction is the one the document has there. */
function draw(source: string, projectMetadata: string[]): Shown {
  const { blocks, root } = parse(source);
  const editor = new Editor({
    element: document.createElement('div'), editable: false, content: root.toJSON(),
    extensions: [...extensions, rawBlocks, directions.configure({ projectMetadata })],
  });
  const elements: HTMLElement[] = [];
  editor.state.doc.forEach((_, at) => elements.push((editor.view.nodeDOM(at) as HTMLElement).cloneNode(true) as HTMLElement));
  editor.destroy();
  const sources = blocks.map(({ from, to }) => source.slice(from, to));
  return {
    sources, elements, nodes: root.children,
    gaps: [...blocks, { from: source.length }].map(({ from }, i) => source.slice(blocks[i - 1]?.to ?? 0, from)),
    keys: blocks.map(({ kind }, i) => `${kind} ${shownSource(sources[i]!)}`),
  };
}

/** Indexes of the blocks that stand beside each other: one on each side where they can be paired, or else a whole run. */
interface Pairing { yours: number[]; theirs: number[]; same: boolean }

function pair(yours: string[], theirs: string[]): Pairing[] {
  const kept = align(yours, theirs);
  const pairings: Pairing[] = [];
  let i = 0;
  for (let j = 0; i < yours.length || j < theirs.length;) {
    if (j < theirs.length && kept[j] === i) {
      pairings.push({ yours: [i++], theirs: [j++], same: true });
      continue;
    }
    const added: number[] = [];
    while (j < theirs.length && kept[j] === -1) added.push(j++);
    const removed: number[] = [];
    for (const end = kept[j] ?? yours.length; i < end; i += 1) removed.push(i);
    if (added.length === removed.length) pairings.push(...added.map((at, k) => ({ yours: [removed[k]!], theirs: [at], same: false })));
    else pairings.push({ yours: removed, theirs: added, same: false });
  }
  return pairings;
}

function row(table: HTMLTableElement, className: string, ...cells: (string | HTMLElement[])[]): void {
  const line = table.insertRow();
  line.className = className;
  for (const content of cells) {
    const cell = line.insertCell();
    if (cells.length === 1) cell.colSpan = 2;
    cell.append(...content instanceof Array ? content : [content]);
  }
}

export function comparison(mine: string, disk: OpenedDocument): HTMLElement {
  const yours = draw(mine, disk.projectMetadata);
  const theirs = draw(disk.text, disk.projectMetadata);
  const region = document.createElement('div');
  region.className = 'comparison';
  region.setAttribute('role', 'region');
  region.setAttribute('aria-label', 'Differences');
  const table = document.createElement('table');
  const head = table.createTHead().insertRow();
  for (const name of ['Yours', 'On disk']) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = name;
    head.append(cell);
  }
  table.createTBody();
  region.append(table);

  let unseen = false;
  let same = 0;
  const closeRun = () => {
    if (same) row(table, 'same', same === 1 ? '1 block is the same' : `${same} blocks are the same`);
    same = 0;
  };
  /** Where the last pairing ended, if it was of one block with one other. Only then do the gaps after them match up. */
  let ends: [number, number] | undefined = [0, 0];
  const compareGaps = () => {
    if (ends && yours.gaps[ends[0]] !== theirs.gaps[ends[1]]) unseen = true;
  };
  for (const { yours: mineAt, theirs: diskAt, same: equal } of pair(yours.keys, theirs.keys)) {
    const single = mineAt.length === 1 && diskAt.length === 1;
    const [i, j] = [mineAt[0]!, diskAt[0]!];
    if (single) compareGaps();
    ends = single ? [i + 1, j + 1] : undefined;
    if (equal) {
      same += 1;
      if (yours.sources[i] !== theirs.sources[j]) unseen = true;
      continue;
    }
    closeRun();
    const side = ({ elements }: Shown, at: number[]) => (at.length ? at.map((index) => elements[index]!) : 'Not in this version');
    row(table, 'different', side(yours, mineAt), side(theirs, diskAt));
    if (single && yours.nodes[i]!.eq(theirs.nodes[j]!)) row(table, 'note', 'These look the same but are written differently in the file');
  }
  closeRun();
  compareGaps();
  if (unseen) {
    const note = document.createElement('p');
    note.textContent = 'There are also differences that can’t be seen, such as line endings or blank lines.';
    region.append(note);
  }
  return region;
}
