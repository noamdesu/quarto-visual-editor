/** What the keyboard and the clipboard may do to a document. */
import { Extension, type Editor } from '@tiptap/core';
import { Fragment, Slice, type Node as ProseMirrorNode } from '@tiptap/pm/model';
import { NodeSelection, Plugin } from '@tiptap/pm/state';

const sources = (doc: ProseMirrorNode) => doc.children.filter((node) => node.type.name === 'source');

/** Selects the construct beside the caret, so that one key press can't delete it. */
function selectConstruct({ state, view }: Editor, side: 'before' | 'after'): boolean {
  const { $from, empty } = state.selection;
  const node = side === 'before' ? $from.nodeBefore : $from.nodeAfter;
  if (!empty || node?.type.name !== 'protected') return false;
  const at = side === 'before' ? $from.pos - node.nodeSize : $from.pos;
  view.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, at)).scrollIntoView());
  return true;
}

export const editing = Extension.create({
  name: 'editing',
  // Before Tiptap's own keys.
  priority: 1000,

  addKeyboardShortcuts() {
    const before = () => selectConstruct(this.editor, 'before');
    const after = () => selectConstruct(this.editor, 'after');
    return {
      Backspace: before, 'Mod-Backspace': before, 'Shift-Backspace': before,
      Delete: after, 'Mod-Delete': after,
      // Line breaks inside a paragraph aren't written yet. Doing nothing beats showing one that isn't saved.
      'Shift-Enter': () => true,
    };
  },

  addProseMirrorPlugins: () => [new Plugin({
    // The blocks that can't be edited yet stay as they are, whatever the selection covered.
    filterTransaction(transaction, state) {
      if (!transaction.docChanged) return true;
      const before = sources(state.doc);
      const after = sources(transaction.doc);
      return before.length === after.length && before.every((node, i) => node === after[i] || node.eq(after[i]!));
    },
    props: {
      // Blank lines part paragraphs. A single line break stays inside one.
      clipboardTextParser(text, _context, _plain, { state: { schema } }) {
        const paragraphs = text.replace(/\r\n?/g, '\n').split(/\n(?:[ \t]*\n)+/)
          .map((part) => schema.node('paragraph', null, part ? schema.text(part) : undefined));
        return new Slice(Fragment.from(paragraphs), 1, 1);
      },
      handleDOMEvents: {
        // The webview's own undo doesn't know the document. Real undo is #4.
        beforeinput(_view, event) {
          if (event.inputType !== 'historyUndo' && event.inputType !== 'historyRedo') return false;
          event.preventDefault();
          return true;
        },
      },
    },
  })],
});
