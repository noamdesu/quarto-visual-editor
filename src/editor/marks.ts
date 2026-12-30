/** Decorations worked out from the document. */
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import type { DecorationSet } from '@tiptap/pm/view';

interface Marks { set: DecorationSet; stale: boolean }

/** The browser and the editor finish with a composition a moment after it ends. */
const SETTLED = 50;

/** Keeps what `decorate` returns up to date, except during a composition, which a change around it would break off. */
export function marksFrom(name: string, decorate: (doc: ProseMirrorNode) => DecorationSet): Plugin {
  const key = new PluginKey<Marks>(name);
  return new Plugin<Marks>({
    key,
    state: {
      init: (_, { doc }) => ({ set: decorate(doc), stale: false }),
      apply(transaction, marks) {
        if (transaction.getMeta('composition') !== undefined) return { set: marks.set.map(transaction.mapping, transaction.doc), stale: true };
        return transaction.docChanged || marks.stale ? { set: decorate(transaction.doc), stale: false } : marks;
      },
    },
    props: {
      decorations: (state) => key.getState(state)?.set,
      handleDOMEvents: {
        compositionend(view) {
          setTimeout(() => {
            // Any transaction brings stale marks up to date, those of the other plugins too.
            if (!view.isDestroyed && !view.composing && key.getState(view.state)?.stale) view.dispatch(view.state.tr);
          }, SETTLED);
          return false;
        },
      },
    },
  });
}
