/** What the editor shows as formatted text. Anything else is a raw block, or a protected construct inside a paragraph. */
export type Construct =
  /** Lines that start with `#`. */
  | 'heading'
  /** Blocks that hold other blocks. */
  | 'quote' | 'list'
  /** Bold, italic, strikeout, superscript and subscript. */
  | 'marks';

export type Visual = ReadonlySet<Construct>;

export const NOTHING: Visual = new Set();

/** What the window shows so far. Saving can handle every construct already, so each is added here once it can be edited on screen. */
export const VISUAL: Visual = new Set(['heading'] as const);
