/**
 * The direction contract shared by the editor, its tests and the Typst filter
 * (src-tauri/resources/filters/rtl.lua). fixtures/rtl/direction-cases.json is the behavior both
 * sides must match.
 */

export type Direction = 'rtl' | 'ltr';

/** What a block stores. `auto` is presentational and is never written to the .qmd. */
export type BlockDirection = Direction | 'auto';

export type InlineRun =
  | { kind: 'text'; text: string }
  /** Skipped when looking for the first strong character. */
  | { kind: 'citation' | 'code' | 'math' | 'note' };

export interface DirectionInput {
  /** `dir` on the block itself. */
  own: BlockDirection;
  /** Nearest explicit `dir` on an enclosing div. Overrides detection. */
  container: Direction | null;
  /** From YAML `dir`, else derived from `lang`. Only a fallback. */
  document: Direction | null;
  runs: InlineRun[];
}

/** The script a paragraph is written in, which sets its line height. `la` stands for every left-to-right one. */
export type Script = 'he' | 'ar' | 'la';

export const directionOf = (script: Script): Direction => (script === 'la' ? 'ltr' : 'rtl');

/** Only letters decide: not digits, marks or punctuation. */
export function firstScript(text: string): Script | null {
  const letter = /\p{L}/u.exec(text)?.[0];
  if (!letter) return null;
  return /\p{Script=Hebrew}/u.test(letter) ? 'he' : /\p{Script_Extensions=Arabic}/u.test(letter) ? 'ar' : 'la';
}

export const scriptOf = (runs: InlineRun[]): Script | null =>
  firstScript(runs.map((run) => (run.kind === 'text' ? run.text : ' ')).join(''));

const ATTRIBUTE = /([^\s={}"']+)([ \t]*=[ \t]*)("[^"]*"|'[^']*'|[^\s{}]*)/g;

/** The `dir` of a Quarto attribute list, such as `{.a dir='rtl'}`, in any quoting style. */
export function explicitDirection(attributes: string): Direction | null {
  for (const [, name, , value] of attributes.matchAll(ATTRIBUTE)) {
    const dir = value!.replace(/^(["'])(.*)\1$/, '$2');
    if (name === 'dir' && (dir === 'rtl' || dir === 'ltr')) return dir;
  }
  return null;
}

/** Sets the `dir` of an attribute list and leaves the rest as written, or takes it away for `auto`. */
export function withDirection(attributes: string, direction: BlockDirection): string {
  const found = [...attributes.matchAll(ATTRIBUTE)].filter(([, name]) => name === 'dir');
  // Quarto 2 wants names and classes before it.
  if (!found.length && direction !== 'auto') {
    return attributes.replace(/(\{?)[ \t]*\}([^}]*)$/, (_, open: string, after: string) => `${open || ' '}dir="${direction}"}${after}`);
  }
  return found.reduceRight((text, { 0: whole, 2: equals, 3: value, index }) => {
    const before = text.slice(0, index);
    const after = text.slice(index + whole.length);
    const quote = /^["']/.exec(value!)?.[0] ?? '';
    if (direction !== 'auto') return `${before}dir${equals}${quote}${direction}${quote}${after}`;
    return /[ \t]$/.test(before) ? before.trimEnd() + after : before + after.trimStart();
  }, attributes);
}

/** The lines put around a paragraph to give it a direction. */
export const directionalDiv = (direction: Direction, ending: string) => ({ before: `::: {dir="${direction}"}${ending}`, after: `${ending}:::` });

/** Whether an attribute list, or a div's first line, says nothing. */
export const isBare = (attributes: string): boolean => /^[ :]*\{\s*\}\s*$/.test(attributes);

/** Whether a div does nothing but set a language and a direction, so that two in place of one mean the same. */
export const setsOnlyLanguage = (attributes: string): boolean =>
  isBare(attributes.replace(ATTRIBUTE, (whole, name: string) => (name === 'dir' || name === 'lang' ? '' : whole)));

/** Precedence: own, container, first strong character, document, `ltr`. */
export function resolveDirection({ own, container, document, runs }: DirectionInput): Direction {
  if (own !== 'auto') return own;
  if (container) return container;
  const script = scriptOf(runs);
  if (script) return directionOf(script);
  return document ?? 'ltr';
}
