/** A path reads left to right, and an extension follows its name, whatever the script of the names. */
export function pathText(text: string): HTMLElement {
  const isolate = (content: string) => {
    const bdi = document.createElement('bdi');
    bdi.textContent = content;
    return bdi;
  };
  const named = (name: string) => {
    const [, stem, extension] = /^(.+)(\.[A-Za-z0-9]+)$/.exec(name) ?? [];
    return stem ? [isolate(stem), extension!] : [isolate(name)];
  };
  const whole = isolate('');
  whole.className = 'code';
  whole.dir = 'ltr';
  // Windows separates folders with a backslash. The separators are kept as they are.
  whole.append(...text.split(/([\\/])/).flatMap((part, i) => (i % 2 ? [part] : named(part))));
  return whole;
}
