/** What the keyboard and the clipboard may do to a document. */
import { Extension, type Editor } from '@tiptap/core';
import { Fragment, Slice, type Node as ProseMirrorNode } from '@tiptap/pm/model';
import { closeHistory, isHistoryTransaction } from '@tiptap/pm/history';
import { NodeSelection, Plugin, TextSelection } from '@tiptap/pm/state';
import { isRaw, isText } from './document';
import { nameOf, withoutName } from './heading';
import { joinLines, setLevelAt } from './style';

const sources = (doc: ProseMirrorNode) => doc.children.filter(isRaw);

/** Selects the construct beside the caret, so that one key press can't delete it. */
function selectConstruct({ state, view }: Editor, side: 'before' | 'after'): boolean {
  const { $from, empty } = state.selection;
  const node = side === 'before' ? $from.nodeBefore : $from.nodeAfter;
  if (!empty || node?.type.name !== 'protected') return false;
  const at = side === 'before' ? $from.pos - node.nodeSize : $from.pos;
  view.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, at)).scrollIntoView());
  return true;
}

/** At the edge between a raw block and its neighbour, steps over it instead of joining the two. */
function stepOver({ state, view }: Editor, side: 'before' | 'after'): boolean {
  const { $from, empty } = state.selection;
  const block = $from.parent;
  if (!empty || $from.depth !== 1 || $from.parentOffset !== (side === 'before' ? 0 : block.content.size)) return false;
  const neighbour = state.doc.maybeChild($from.index(0) + (side === 'before' ? -1 : 1));
  if (!isRaw(block) && !isRaw(neighbour)) return false;
  if (!neighbour) return true;
  const { tr } = state;
  tr.setSelection(TextSelection.create(tr.doc, side === 'before' ? $from.before() - 1 : $from.after() + 1));
  // An empty paragraph has nothing to keep it.
  if (!isRaw(block) && !block.childCount) tr.delete($from.before(), $from.after());
  view.dispatch(tr.scrollIntoView());
  return true;
}

/** At the start of a heading, makes it a paragraph. */
function endHeading({ state, view }: Editor): boolean {
  const { $from, empty } = state.selection;
  if (!empty || $from.parentOffset || $from.parent.type.name !== 'heading') return false;
  const tr = closeHistory(state.tr);
  setLevelAt(tr, $from.before(), 0);
  view.dispatch(tr.scrollIntoView());
  // What comes next is a step of its own.
  view.dispatch(closeHistory(view.state.tr));
  return true;
}

/** Divides a heading. At its end a paragraph starts, which follows its own text, whatever direction the heading was given. */
function splitHeading(editor: Editor): boolean {
  const { state, view } = editor;
  const tr = state.tr.deleteSelection();
  const { $from } = tr.selection;
  const { type, attrs, content } = $from.parent;
  if (type.name !== 'heading') return false;
  // An empty heading isn't saved, so nobody needs another one below it.
  if (!content.size && !tr.docChanged) return endHeading(editor);
  if (!$from.parentOffset) return false;
  // The attributes belong to one heading, not to both halves of it.
  const after = $from.parentOffset < content.size ? { type, attrs: { ...attrs, attributes: '' } } : { type: state.schema.nodes.paragraph! };
  view.dispatch(tr.split($from.pos, 1, [after]).scrollIntoView());
  return true;
}

/** The names of the headings that have text. One whose text was cut gives its name up to where that is pasted. */
const namesIn = (doc: ProseMirrorNode) => new Set(doc.children.flatMap((node) => (node.childCount ? nameOf(node.attrs.attributes as string | undefined) ?? [] : [])));

export const editing = Extension.create({
  name: 'editing',
  // Before Tiptap's own keys.
  priority: 1000,

  addKeyboardShortcuts() {
    const before = () => selectConstruct(this.editor, 'before') || endHeading(this.editor) || stepOver(this.editor, 'before');
    const after = () => selectConstruct(this.editor, 'after') || stepOver(this.editor, 'after');
    return {
      Backspace: before, 'Mod-Backspace': before, 'Shift-Backspace': before,
      Delete: after, 'Mod-Delete': after,
      Enter: () => splitHeading(this.editor),
      // A raw block takes any line. Line breaks inside a paragraph aren't written yet. Doing nothing beats showing one that isn't saved.
      'Shift-Enter': () => this.editor.commands.newlineInCode() || true,
    };
  },

  addProseMirrorPlugins: () => [new Plugin({
    // Raw blocks are edited one at a time, and stay in place whatever the selection covered. Only front matter can be
    // added, to a document that has none, and undo takes it away again.
    filterTransaction(transaction, state) {
      if (!transaction.docChanged || isHistoryTransaction(transaction)) return true;
      const before = sources(state.doc);
      const after = sources(transaction.doc);
      const isFrontMatter = (node?: ProseMirrorNode) => node?.attrs.kind === 'metadata';
      if (isFrontMatter(after[0]) && after[0] === transaction.doc.firstChild && !isFrontMatter(before[0])) after.shift();
      return before.length === after.length && before.every((node, i) => node.attrs.kind === after[i]!.attrs.kind);
    },
    // However line breaks come into a heading, it stays on one line. An empty one keeps no name that another has.
    appendTransaction(transactions, _, { doc, tr }) {
      if (!transactions.some(({ docChanged }) => docChanged) || transactions.some(isHistoryTransaction)) return null;
      const places: number[] = [];
      doc.descendants((node, at) => {
        if (node.type.name === 'heading') places.push(at);
        return !isText(node);
      });
      const names = namesIn(doc);
      for (const at of places.reverse()) {
        joinLines(tr, at);
        const { childCount, attrs } = doc.nodeAt(at)!;
        const attributes = attrs.attributes as string;
        if (!childCount && names.has(nameOf(attributes) ?? '')) tr.setNodeAttribute(at, 'attributes', withoutName(attributes));
      }
      return tr.docChanged ? tr : null;
    },
    props: {
      // The name of a heading, which links lead to, belongs to one. What was cut or dragged takes it along.
      transformPasted(slice, { state, dragging }) {
        if (dragging?.move) return slice;
        const taken = namesIn(state.doc);
        const free = (node: ProseMirrorNode) => {
          const name = nameOf(node.attrs.attributes as string | undefined);
          return name && taken.has(name) ? node.type.create({ ...node.attrs, attributes: withoutName(node.attrs.attributes as string) }, node.content, node.marks) : node;
        };
        return new Slice(Fragment.from(slice.content.content.map(free)), slice.openStart, slice.openEnd);
      },
      // Blank lines part paragraphs. A single line break stays inside one.
      clipboardTextParser(text, _context, _plain, { state: { schema } }) {
        const paragraphs = text.replace(/\r\n?/g, '\n').split(/\n(?:[ \t]*\n)+/)
          .map((part) => schema.node('paragraph', null, part ? schema.text(part) : undefined));
        return new Slice(Fragment.from(paragraphs), 1, 1);
      },
      // A raw block holds only text, so a construct dropped there becomes its source.
      handleDrop(view, event, slice, moved) {
        const at = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
        if (at === undefined || !isRaw(view.state.doc.resolve(at).parent)) return false;
        const { tr } = view.state;
        if (moved) tr.deleteSelection();
        const text = slice.content.textBetween(0, slice.content.size, '\n\n', (node) => node.attrs.source as string);
        view.dispatch(tr.insertText(text, tr.mapping.map(at)));
        return true;
      },
    },
  })],
});
