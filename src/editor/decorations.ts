/** Decorations worked out from the document. */
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import type { DecorationSet } from '@tiptap/pm/view';

interface Kept { set: DecorationSet; stale: boolean }

/** The browser and the editor finish with a composition a moment after it ends. */
const SETTLED = 50;

/** Keeps what `decorate` returns up to date, except during a composition, which a change around it would break off. */
export function decorationsFrom(name: string, decorate: (doc: ProseMirrorNode) => DecorationSet): Plugin {
  const key = new PluginKey<Kept>(name);
  return new Plugin<Kept>({
    key,
    state: {
      init: (_, { doc }) => ({ set: decorate(doc), stale: false }),
      apply(transaction, kept) {
        if (transaction.getMeta('composition') !== undefined) return { set: kept.set.map(transaction.mapping, transaction.doc), stale: true };
        return transaction.docChanged || kept.stale ? { set: decorate(transaction.doc), stale: false } : kept;
      },
    },
    props: {
      decorations: (state) => key.getState(state)?.set,
      handleDOMEvents: {
        compositionend(view) {
          setTimeout(() => {
            // Any transaction brings stale decorations up to date, those of the other plugins too.
            if (!view.isDestroyed && !view.composing && key.getState(view.state)?.stale) view.dispatch(view.state.tr);
          }, SETTLED);
          return false;
        },
      },
    },
  });
}
