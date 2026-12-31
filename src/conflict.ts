import { comparison } from './comparison';
import { ask, CANCEL } from './dialog';
import { readAgain, type OpenedDocument } from './ipc';
import { finishComposing, textOf, type OpenFile } from './open-file';

interface Outcomes {
  /** Replaces the version on disk that has this hash. */
  write: (expected: string) => Promise<string>;
  /** Shows the version on disk in place of the open one. */
  load: (disk: OpenedDocument) => void;
}

/**
 * After a refused save: if the file was changed outside the editor, asks which version to keep.
 * An answer holds only for the version it was given about.
 */
export async function settle(target: OpenFile, path: string, refusal: unknown, { write, load }: Outcomes): Promise<string> {
  // A file that can't be read can't be compared, and the refusal says what is wrong with it.
  let disk = await readAgain(path).catch(() => undefined);
  if (!disk || disk.hash === target.hash) throw refusal;
  const choices = [{ id: 'keep', label: 'Keep mine' }, { id: 'load', label: 'Load the disk version' }, CANCEL];
  let again = '';
  const look = (now: OpenedDocument) => {
    again = now.hash === disk!.hash ? '' : ' again';
    disk = now;
  };
  for (;;) {
    let choice = disk.text === textOf(target) ? 'keep' : await ask(`This file was changed${again} outside the editor, so your version was not saved.`, [{ id: 'compare', label: 'Compare' }, ...choices]);
    if (choice === 'compare') choice = await ask('Your version and the one on disk', choices, comparison(textOf(target), disk));
    if (choice === 'keep') {
      try {
        return await write(disk.hash);
      } catch (error) {
        const now: OpenedDocument | undefined = await readAgain(path).catch(() => undefined);
        if (!now || now.hash === disk.hash) throw error;
        look(now);
      }
    } else if (choice === 'load') {
      const given = textOf(target);
      const now = await readAgain(path);
      await finishComposing(target);
      // The answer covers neither another version nor what was typed while the file was read.
      if (now.hash === disk.hash && textOf(target) === given) {
        load(now);
        return 'Loaded the disk version';
      }
      look(now);
    } else return 'Not saved';
  }
}
