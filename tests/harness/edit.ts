/** Edits a document the way the window does, without a window. */
import { Transform } from '@tiptap/pm/transform';
import { parse, serialize } from '../../src/editor/document';
import { VISUAL, type Visual } from '../../src/editor/visual';

export interface Hands {
  /** Puts `text` in place of the first `found`, as typing over a selection does. */
  type: (found: string, text: string) => void;
  /** The same inside a raw block. `type` looks only in paragraphs and headings. */
  raw: (found: string, text: string) => void;
  /** Presses Enter just before the first `found`. */
  split: (found: string) => void;
  /** Joins the paragraph that starts with `start` to the one before it, as Backspace does. */
  join: (start: string) => void;
  /** Deletes the whole paragraph that starts with `start`. */
  drop: (start: string) => void;
  /** Moves the whole paragraph that starts with `start` to the end of the document. */
  move: (start: string) => void;
  /** Adds a paragraph after the one that starts with `start`. */
  add: (start: string, text: string) => void;
}

/** Opens `source`, edits it the way the window does, and returns what would be saved. `visual` is what the window edits as text. */
export function edited(source: string, edit: (hands: Hands) => void, visual: Visual = VISUAL): string {
  const opened = parse(source, visual);
  const tr = new Transform(opened.root);
  const { schema } = opened.root.type;
  const find = (found: string, blocks = ['paragraph', 'heading']) => {
    let at = -1;
    tr.doc.descendants((node, pos, parent) => {
      if (at === -1 && node.isText && blocks.includes(parent!.type.name) && node.text!.includes(found)) at = pos + node.text!.indexOf(found);
    });
    if (at === -1) throw new Error(`not in a ${blocks[0]}: ${found}`);
    return at;
  };
  const replace = (at: number, found: string, text: string) => {
    // Typing over formatted text goes on with its formatting.
    if (text) tr.replaceWith(at, at + found.length, schema.text(text, tr.doc.nodeAt(at)!.marks));
    else tr.delete(at, at + found.length);
  };
  edit({
    type: (found, text) => replace(find(found), found, text),
    raw: (found, text) => replace(find(found, ['source']), found, text),
    split: (found) => tr.split(find(found)),
    join: (start) => tr.join(find(start) - 1),
    drop: (start) => {
      const at = tr.doc.resolve(find(start));
      tr.delete(at.before(), at.after());
    },
    move: (start) => {
      const at = tr.doc.resolve(find(start));
      const node = at.parent;
      tr.delete(at.before(), at.after());
      tr.insert(tr.doc.content.size, node);
    },
    add: (start, text) => tr.insert(tr.doc.resolve(find(start)).after(), schema.node('paragraph', null, schema.text(text))),
  });
  tr.doc.check();
  return serialize({ ...opened, root: tr.doc });
}
