/** Reads the line of a heading, as Quarto 2 does: only `#` makes one, and closing `#`s are text. */
import { isBare } from './direction';
import { readInline } from './inline';

export interface Heading {
  level: number;
  /** Where the text is, without the markup around it. */
  from: number;
  to: number;
  /** The attribute list at the end, such as `{#sec-intro .unnumbered}`, or nothing. */
  attributes: string;
}

const NAME = String.raw`[A-Za-z][\w.-]*`;
/** Quarto 2 refuses a list in another order, and most of what has other characters. */
const ATTRIBUTES = new RegExp(
  String.raw`^\{[ \t]*(?:-(?=\})|(?:#\w[\w.-]*(?=[ \t}])[ \t]*)?(?:\.${NAME}[ \t]*)*(?:${NAME}[ \t]*=[ \t]*(?:"[^"{}]*"|'[^'{}]*'|[\w.%-]+)(?=[ \t}])[ \t]*)*)[ \t]*\}$`);
/** Quarto 2 takes the last of two directions, which would be easy to get wrong. */
const TWO_DIRECTIONS = /[\s{]dir[ \t]*=.*\sdir[ \t]*=/;
export const isAttributes = (text: string): boolean => ATTRIBUTES.test(text) && !TWO_DIRECTIONS.test(text);

const ID = /^\{[ \t]*#([\w.-]+)[ \t]*/;
/** What a link calls a heading by, without its `#`. */
export const nameOf = (attributes = ''): string | undefined => ID.exec(attributes)?.[1];
/** The rest of its attributes. */
export function withoutName(attributes: string): string {
  const rest = attributes.replace(ID, '{');
  return isBare(rest) ? '' : rest;
}

const MARKER = /^(#{1,6})(?:[ \t]+|$)/;
const BLANKS = /(?<!\\)[ \t]+$/;

/** The heading that a line is, or undefined where it isn't one or Quarto 2 would refuse it. */
export function headingIn(line: string): Heading | undefined {
  const marker = MARKER.exec(line);
  if (!marker) return undefined;
  const from = marker[0].length;
  let text = line.slice(from);
  let attributes = '';
  if (/[{}]/.test(text)) {
    let at = 0;
    for (const part of readInline(text)) {
      if (part.source === '{' || part.source === '}') {
        attributes = text.slice(at).replace(/[ \t]+$/, '');
        if (!isAttributes(attributes)) return undefined;
        text = text.slice(0, at);
        break;
      }
      at += part.source.length;
    }
  }
  return { level: marker[1]!.length, from, to: from + text.replace(BLANKS, '').length, attributes };
}
