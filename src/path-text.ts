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
  whole.append(...text.split('/').flatMap((name, i) => (i === 0 ? named(name) : ['/', ...named(name)])));
  return whole;
}
