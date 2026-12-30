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

/** The `dir` of a Quarto attribute list, such as `{.a dir='rtl'}`, in any quoting style. */
export function explicitDirection(attributes: string): Direction | null {
  for (const [, name, value] of attributes.matchAll(/([^\s={}"']+)=("[^"]*"|'[^']*'|[^\s{}]*)/g)) {
    const dir = value!.replace(/^(["'])(.*)\1$/, '$2');
    if (name === 'dir' && (dir === 'rtl' || dir === 'ltr')) return dir;
  }
  return null;
}

/** Precedence: own, container, first strong character, document, `ltr`. */
export function resolveDirection({ own, container, document, runs }: DirectionInput): Direction {
  if (own !== 'auto') return own;
  if (container) return container;
  const script = scriptOf(runs);
  if (script) return directionOf(script);
  return document ?? 'ltr';
}
