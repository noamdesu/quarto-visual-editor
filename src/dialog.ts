/** The choice that does nothing, as Escape does. */
export const CANCEL = { id: 'cancel', label: 'Cancel' };

/**
 * Asks a question over the window and resolves to the id of the choice taken. Escape resolves to
 * undefined, which means "do nothing". The focus goes to the first choice, or into `content`
 * if there is any. Afterwards it is back where it was, and so is the caret. A name in the question comes
 * as an element that isolates it.
 */
export function ask(question: string | (string | HTMLElement)[], choices: { id: string; label: string }[], content?: HTMLElement): Promise<string | undefined> {
  const before = document.activeElement;
  const selection = getSelection()!;
  const { anchorNode, anchorOffset, focusNode, focusOffset } = selection;
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby', 'question');
  const heading = document.createElement('p');
  heading.id = 'question';
  heading.append(...[question].flat());
  const buttons = document.createElement('div');
  buttons.className = 'choices';
  if (content) {
    // Focusable, so that the keyboard can scroll it.
    content.tabIndex = 0;
    content.autofocus = true;
    dialog.classList.add('wide');
  }
  dialog.append(heading, ...(content ? [content] : []), buttons);
  document.body.append(dialog);
  return new Promise((resolve) => {
    // All at once, so that a key pressed right after the answer isn't lost.
    const answer = (id?: string) => {
      dialog.close();
      dialog.remove();
      // A click in the dialog moved the caret. Putting it back can move the focus, so that comes last.
      if (anchorNode?.isConnected && focusNode?.isConnected) selection.setBaseAndExtent(anchorNode, anchorOffset, focusNode, focusOffset);
      if (before instanceof HTMLElement) before.focus();
      resolve(id);
    };
    buttons.append(...choices.map(({ id, label }) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => answer(id));
      return button;
    }));
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      answer();
    });
    dialog.showModal();
  });
}

/** Whether a question is waiting for its answer, and nothing behind it may be changed. */
export const isAsking = (): boolean => document.querySelector('dialog[open]') !== null;
