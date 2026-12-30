/** What the YAML metadata says about a document's direction. */
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { parseDocument } from 'yaml';
import { scan } from './blocks';
import { directionOf, type Direction, type Script } from './direction';

/** What a paragraph with no letters falls back on. */
export interface Defaults { dir: Direction | null; script: Script | null }

const ARABIC = new Set(['ar', 'fa', 'ur', 'ps', 'sd', 'ug', 'ckb']);
const HEBREW = new Set(['he', 'iw', 'yi']);

function scriptOfLanguage(language: string): Script {
  const [primary, ...subtags] = language.toLowerCase().split(/[-_]/);
  const script = subtags.find((subtag) => subtag.length === 4);
  if (script) return script === 'arab' ? 'ar' : script === 'hebr' ? 'he' : 'la';
  return ARABIC.has(primary!) ? 'ar' : HEBREW.has(primary!) ? 'he' : 'la';
}

const isMap = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** One file's settings, those for Typst before the general ones. Broken YAML has none. */
export function layers(yaml: string): Record<string, unknown>[] {
  try {
    const settings: unknown = parseDocument(yaml, { uniqueKeys: false }).toJS();
    if (!isMap(settings)) return [];
    const typst = isMap(settings.format) ? settings.format.typst : undefined;
    return isMap(typst) ? [typst, settings] : [settings];
  } catch {
    return [];
  }
}

function frontMatter(root: ProseMirrorNode): string {
  const text = root.firstChild?.textContent ?? '';
  return text.startsWith('---') && scan(text)[0]?.kind === 'metadata' ? text.split('\n').slice(1, -1).join('\n') : '';
}

/** `inherited` holds the project's metadata files, outermost first. The nearest setting wins, and `dir` wins over `lang`. */
export function documentDefaults(root: ProseMirrorNode, inherited: readonly string[]): Defaults {
  const settings = [...inherited, frontMatter(root)].reverse().flatMap(layers);
  const dir = settings.map((layer) => layer.dir).find((value) => value === 'rtl' || value === 'ltr');
  const lang = settings.map((layer) => layer.lang).find((value) => typeof value === 'string');
  const script = lang === undefined ? null : scriptOfLanguage(lang);
  return { dir: dir ?? (script && directionOf(script)), script };
}
