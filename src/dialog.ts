/**
 * Asks a question over the window and resolves to the id of the choice taken. Escape resolves to
 * undefined, which means "do nothing". The focus goes to the first choice, or into `content`
 * if there is any, and afterwards back to where it was.
 */
export function ask(question: string, choices: { id: string; label: string }[], content?: HTMLElement): Promise<string | undefined> {
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby', 'question');
  const heading = document.createElement('p');
  heading.id = 'question';
  heading.textContent = question;
  const buttons = document.createElement('div');
  buttons.className = 'choices';
  buttons.append(...choices.map(({ id, label }) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', () => dialog.close(id));
    return button;
  }));
  if (content) {
    // Focusable, so that the keyboard can scroll it.
    content.tabIndex = 0;
    content.autofocus = true;
    dialog.classList.add('wide');
  }
  dialog.append(heading, ...(content ? [content] : []), buttons);
  document.body.append(dialog);
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(dialog.returnValue || undefined);
    });
    dialog.showModal();
  });
}

/** Whether a question is waiting for its answer, and nothing behind it may be changed. */
export const isAsking = (): boolean => document.querySelector('dialog[open]') !== null;
