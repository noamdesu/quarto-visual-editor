/**
 * Asks a question over the window and resolves to the id of the choice taken. Escape resolves to
 * undefined, which means "do nothing". The focus goes to the first choice, and afterwards back to where it was.
 */
export function ask(question: string, choices: { id: string; label: string }[]): Promise<string | undefined> {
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
  dialog.append(heading, buttons);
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
