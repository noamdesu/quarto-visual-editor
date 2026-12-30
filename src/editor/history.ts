/** Undo and redo. */
import { Extension } from '@tiptap/core';
import { history, isHistoryTransaction, undoDepth } from '@tiptap/pm/history';
import { Plugin, PluginKey, type SelectionBookmark } from '@tiptap/pm/state';

/** The selection before each edit that has been undone, by the number of edits before it. */
type Selections = ReadonlyMap<number, SelectionBookmark>;
const key = new PluginKey<Selections>('undoneSelections');

export const undoHistory = Extension.create({
  name: 'undoHistory',
  addProseMirrorPlugins: () => [
    history({ depth: Infinity }),
    // The library restores the selection on the first undo of an edit, and only guesses it once that edit was redone.
    // It comes after `history`, whose new state it reads.
    new Plugin<Selections>({
      key,
      state: {
        init: () => new Map(),
        apply(transaction, selections, before, after) {
          if (!transaction.docChanged) return selections;
          const depth = undoDepth(after);
          if (!isHistoryTransaction(transaction)) return new Map([...selections].filter(([at]) => at < undoDepth(before)));
          if (depth > undoDepth(before) || selections.has(depth)) return selections;
          return new Map(selections).set(depth, transaction.selection.getBookmark());
        },
      },
      appendTransaction(transactions, before, after) {
        if (!transactions.some(isHistoryTransaction) || undoDepth(after) >= undoDepth(before)) return null;
        const selection = key.getState(after)!.get(undoDepth(after))?.resolve(after.doc);
        return selection && !selection.eq(after.selection) ? after.tr.setSelection(selection) : null;
      },
    }),
  ],
});
