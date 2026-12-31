/** Sets the direction of paragraphs inside a raw block, by editing the `:::` lines around them. */
import { DIV_CLOSE, scan, type Block } from './blocks';
import { directionalDiv, explicitDirection, isBare, setsOnlyLanguage, withDirection, type BlockDirection, type Direction } from './direction';
import { mend, SEAM } from './seams';

export const NOT_PARAGRAPHS = 'Direction can be set on paragraphs. Edit this raw block as text instead';
export const PHRASE = 'In a raw block, select whole paragraphs, or write [phrase]{dir="rtl"} yourself';
export const SHARED = 'This direction belongs to the whole ::: block. Select all of it to change it';

interface Div {
  /** Its first line, and where that ends. */
  open: string;
  close: string;
  direction: Direction | null;
  children: Block[];
}
interface Edit { from: number; to: number; text: string }
interface Selected { from: number; to: number }

/** Whether a selection covers any of a place. One that only reaches the edge of it doesn't, but a caret there is in it. */
export const covers = (selected: Selected, { from, to }: Selected): boolean =>
  selected.from <= to && selected.to >= from
  && (selected.from === selected.to || from === to || (selected.from !== to && selected.to !== from));

/** Whether a selection is only a part of a paragraph. */
const isPhrase = (selected: Selected, { from, to }: Selected): boolean =>
  selected.from < selected.to && selected.from >= from && selected.to <= to && (selected.from > from || selected.to < to);

function wrap({ from, to }: Selected, direction: Direction): Edit[] {
  const { before, after } = directionalDiv(direction, '\n');
  return [{ from, to: from, text: before }, { from: to, to, text: after }];
}

function divOf(text: string, { from, to, unclosed }: Block): Div | undefined {
  const [open, ...rest] = text.slice(from, to).split('\n');
  const close = rest.pop();
  if (unclosed || !/^ {0,3}:{3}/.test(open!) || close === undefined || !DIV_CLOSE.test(close)) return undefined;
  const start = from + open!.length + 1;
  const moved = <T extends Selected>(place: T): T => ({ ...place, from: place.from + start, to: place.to + start });
  const children = scan(rest.join('\n')).map((child) => ({ ...moved(child), ...(child.wrapped && { wrapped: moved(child.wrapped) }) }));
  return { open: open!, close, direction: explicitDirection(open!), children };
}

/** Changes the direction a div sets, and takes the div away if it does nothing else. */
function setDiv({ from, to }: Block, { open, children }: Div, direction: BlockDirection): Edit[] {
  const changed = withDirection(open, direction);
  return isBare(changed)
    ? [{ from, to: children[0]!.from, text: SEAM }, { from: children.at(-1)!.to, to, text: SEAM }]
    : [{ from, to: from + open.length, text: changed }];
}

/** Takes away every direction set inside a block. */
function clear(text: string, block: Block): Edit[] {
  const div = divOf(text, block);
  if (!div?.children.length) return [];
  return [...(div.direction ? setDiv(block, div, 'auto') : []), ...div.children.flatMap((child) => clear(text, child))];
}

/** Gives some of the children of a div another direction than the rest, by dividing it. */
function divide(block: Block, { open, close, children }: Div, chosen: Set<Block>, direction: BlockDirection): Edit[] {
  const changed = withDirection(open, direction);
  const fences = (child: Block) => (!chosen.has(child) ? { before: `${open}\n`, after: `\n${close}` }
    : isBare(changed) ? { before: SEAM, after: SEAM } : { before: `${changed}\n`, after: `\n${close}` });
  const edits: Edit[] = [];
  children.forEach((child, i) => {
    const previous = children[i - 1];
    if (!previous) {
      if (chosen.has(child)) edits.push({ from: block.from, to: child.from, text: fences(child).before });
    } else if (chosen.has(previous) !== chosen.has(child)) {
      edits.push({ from: previous.to, to: previous.to, text: fences(previous).after }, { from: child.from, to: child.from, text: fences(child).before });
    }
  });
  const last = children.at(-1)!;
  if (chosen.has(last)) edits.push({ from: last.to, to: block.to, text: fences(last).after });
  return edits;
}

/** The edits that set the direction of what is selected in a block, or why there are none. `around` is the direction it inherits. */
function editsFor(text: string, block: Block, selected: Selected, direction: BlockDirection, around: Direction | null): Edit[] | string {
  const div = divOf(text, block);
  if (!div?.children.length) return NOT_PARAGRAPHS;
  const { children } = div;
  const inside = children.filter((child) => covers(selected, child));
  // On one of its own lines, the div as a whole is meant.
  const touched = inside.length ? inside : children;
  const [only] = touched;
  if (inside.length === 1) {
    if (divOf(text, only!)) return editsFor(text, only!, selected, direction, div.direction ?? around);
    if (isPhrase(selected, only!)) return PHRASE;
  }
  if (div.direction && touched.length === children.length) return [...setDiv(block, div, direction), ...children.flatMap((child) => clear(text, child))];

  const now = div.direction ?? around;
  const edits: Edit[] = [];
  const chosen = new Set<Block>();
  let refusal: string | undefined = NOT_PARAGRAPHS;
  for (const child of touched) {
    if (divOf(text, child)) {
      const result = editsFor(text, child, child, direction, now);
      if (typeof result !== 'string') {
        edits.push(...result);
        refusal = undefined;
      } else if (result === SHARED) return SHARED;
    } else if (child.kind === 'paragraph') {
      refusal = undefined;
      if (now ? now !== direction : direction !== 'auto') chosen.add(child);
    }
  }
  if (refusal) return refusal;
  if (!chosen.size) return edits;
  if (div.direction) return setsOnlyLanguage(div.open) ? [...edits, ...divide(block, div, chosen, direction)] : SHARED;
  if (direction === 'auto') return SHARED;
  return [...edits, ...[...chosen].flatMap((child) => wrap(child, direction))];
}

/** The text of a raw block once what is selected in it has this direction. */
export function directRaw(text: string, selected: Selected, direction: BlockDirection): { text: string } | string {
  const [block, ...rest] = scan(text);
  if (!block || (selected.from < selected.to && !text.slice(selected.from, selected.to).trim())) return NOT_PARAGRAPHS;
  // An edited raw block may hold several blocks by now.
  const touched = [block, ...rest].filter((one) => covers(selected, one));
  const results = touched.map((one) => (one.kind === 'paragraph' && !one.wrapped
    ? wrapAlone(one, selected, direction) : editsFor(text, one, selected, direction, null)));
  const refusals = results.filter((result) => typeof result === 'string');
  const shared = refusals.find((reason) => reason !== NOT_PARAGRAPHS);
  if (shared || refusals.length === results.length) return shared ?? NOT_PARAGRAPHS;
  let changed = text;
  const edits = results.flatMap((result) => (typeof result === 'string' ? [] : result));
  for (const { from, to, text: put } of edits.sort((a, b) => b.from - a.from || b.to - a.to)) changed = changed.slice(0, from) + put + changed.slice(to);
  return { text: mend(changed, '\n') };
}

function wrapAlone(paragraph: Block, selected: Selected, direction: BlockDirection): Edit[] | string {
  if (isPhrase(selected, paragraph)) return PHRASE;
  return direction === 'auto' ? [] : wrap(paragraph, direction);
}
