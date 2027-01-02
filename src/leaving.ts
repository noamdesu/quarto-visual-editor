import { ask, CANCEL } from './dialog';
import { finishComposing, isUnsaved, SAVED, textOf, type OpenFile } from './open-file';

/**
 * Returns a check to make right before the open document goes. It gives nothing if the document may go: it has no
 * unsaved changes, or the user saved or discarded them. Otherwise it gives what to say while the document stays.
 * A save that fails throws. The user can type during any wait, so check again after one: discarding covers only
 * the text it was answered about. `onAsk` runs before each question.
 */
export function leaving(before: string, current: () => OpenFile | undefined, save: (file: OpenFile) => Promise<string>, onAsk?: () => Promise<unknown>): () => Promise<string | undefined> {
  let discarded: string | undefined;
  return async () => {
    for (;;) {
      const file = current();
      if (file) await finishComposing(file);
      if (!file || !isUnsaved(file) || textOf(file) === discarded) return undefined;
      await onAsk?.();
      const choice = await ask(`Save your changes before ${before}?`, [
        { id: 'save', label: 'Save' }, { id: 'discard', label: 'Discard' }, CANCEL,
      ]);
      if (choice === 'discard') discarded = textOf(file);
      else if (choice !== 'save') return '';
      else {
        // The user may still cancel choosing where, or load another program's version instead.
        const outcome = await save(file);
        if (outcome !== SAVED) return outcome;
      }
    }
  };
}
