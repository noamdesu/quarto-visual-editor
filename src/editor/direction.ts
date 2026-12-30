/**
 * The direction contract shared by the editor, its tests and the Typst filter
 * (src-tauri/resources/filters/rtl.lua). M1 implements `ResolveDirection`;
 * fixtures/rtl/direction-cases.json is the behavior both sides must match.
 */

export type Direction = 'rtl' | 'ltr';

/** What a block stores. `auto` is presentational and is never written to the .qmd. */
export type BlockDirection = Direction | 'auto';

export type InlineRun =
  | { kind: 'text'; text: string }
  /** Skipped when looking for the first strong character. */
  | { kind: 'citation' | 'code' | 'math' };

export interface DirectionInput {
  /** `dir` on the block itself. */
  own: BlockDirection;
  /** Nearest explicit `dir` on an enclosing div. Overrides detection. */
  container: Direction | null;
  /** From YAML `dir`, else derived from `lang`. Only a fallback. */
  document: Direction | null;
  runs: InlineRun[];
}

/** Precedence: own, container, first strong character, document, `ltr`. */
export type ResolveDirection = (input: DirectionInput) => Direction;
