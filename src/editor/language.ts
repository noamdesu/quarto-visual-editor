/** Sets the document's language by adding one line to its front matter. */
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import type { Transform } from '@tiptap/pm/transform';
import { scan } from './blocks';
import { isRaw } from './document';
import { layers } from './metadata';
import { frontMatterProblem } from './warnings';

export type Language = 'he' | 'ar';

/** The YAML in a raw block that Quarto reads as settings, and where its last line starts and ends in the block. */
function settingsIn(raw: ProseMirrorNode): { yaml: string; close: number } | undefined {
  const text = raw.textContent;
  const block = text.startsWith('---') ? scan(text)[0] : undefined;
  if (block?.kind !== 'metadata') return undefined;
  const close = text.lastIndexOf('\n', block.to - 1) + 1;
  return { yaml: text.slice(text.indexOf('\n') + 1, close), close };
}

const lineFor = (yaml: string, language: Language) => `${/^( *)[^\s#]/m.exec(yaml)?.[1] ?? ''}lang: ${language}\n`;

/** Whether one more line leaves every other setting as it was. It doesn't when the settings are a list, or in braces. */
function takesLine(yaml: string): boolean {
  const before = layers(yaml).at(-1) ?? {};
  const after = layers(yaml + lineFor(yaml, 'he')).at(-1);
  return JSON.stringify({ ...before, lang: 'he' }) === JSON.stringify(after);
}

/** Why the language can't be set here, if it can't. */
export function languageProblem(root: ProseMirrorNode): string | undefined {
  const problem = frontMatterProblem(root);
  if (problem) return problem;
  const settings = root.children.filter(isRaw).map(settingsIn);
  const present = settings.flatMap((block) => (block ? layers(block.yaml) : [])).find((layer) => 'lang' in layer);
  if (present) {
    return typeof present.lang === 'string' ? `The front matter already sets lang to ${present.lang}. Change it there` : 'The front matter already has a lang setting. Change it there';
  }
  const first = root.firstChild;
  const front = isRaw(first) ? settings[0] : undefined;
  if (front ? takesLine(front.yaml) : first?.attrs.kind !== 'metadata' || !first.childCount) return undefined;
  return 'The front matter is not a plain list of settings. Add the line lang: he or lang: ar by hand';
}

export function addLanguage(tr: Transform, language: Language): void {
  if (languageProblem(tr.doc)) return;
  const first = tr.doc.firstChild;
  const { schema } = tr.doc.type;
  const front = first && isRaw(first) ? settingsIn(first) : undefined;
  if (front) {
    tr.insert(1 + front.close, schema.text(lineFor(front.yaml, language)));
    return;
  }
  const text = schema.text(`---\n${lineFor('', language)}---`);
  // Front matter that was emptied leaves its block.
  if (first?.attrs.kind === 'metadata') tr.insert(1, text);
  else tr.insert(0, schema.node('source', { kind: 'metadata' }, text));
}
