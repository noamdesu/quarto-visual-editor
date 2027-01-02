/** Writes the delimiters around formatted text. */
import { isBlank, isHardBreak, isLineEnd, type Piece } from './escape';
import { endsInWord, PLAIN_UNDERSCORE, startsWithWord, type Mark } from './inline';

const isSame = (a: Mark, b: Mark) => a.name === b.name && a.delimiter === b.delimiter;
const marksOf = (piece: Piece | undefined): readonly Mark[] => piece?.marks ?? [];
const has = (piece: Piece | undefined, mark: Mark) => marksOf(piece).some((other) => isSame(other, mark));

const isSpace = (piece: Piece | undefined) => isBlank(piece) || isLineEnd(piece) || isHardBreak(piece);

/** Formatted text from its first delimiter to its last. */
interface Span { mark: Mark; open: Piece; close: Piece }

/** Puts the delimiters of each mark around the parts that have it. */
export function delimit(list: Piece[]): Piece[] {
  if (!list.some((piece) => marksOf(piece).length)) return list;
  const parts = withoutEdges(list).map(joinScript);
  const written: Piece[] = [];
  const spans: Span[] = [];
  const open: Span[] = [];
  const delimiter = ({ delimiter: source }: Mark, opens: boolean): Piece => ({ text: '', source, protected: true, delimiter: true, opens });
  for (let i = 0; i <= parts.length; i += 1) {
    while (open.some(({ mark }) => !has(parts[i], mark))) written.push(open.pop()!.close);
    // Formatting that is opened again after another ended waits for the text.
    const starting = (isSpace(parts[i]) ? [] : marksOf(parts[i])).filter((mark) => !open.some((span) => isSame(span.mark, mark)))
      .map((mark) => ({ mark, end: endOf(parts, i, mark) }));
    // The longest goes outside. Where two are as long, the order is that of the file.
    const before = parts.slice(i, Math.max(i, ...starting.map(({ end }) => end))).find(({ origin }) => marksOf(origin).length > 1)?.origin;
    const place = (mark: Mark) => marksOf(before).findIndex((other) => isSame(other, mark));
    starting.sort((a, b) => b.end - a.end || place(a.mark) - place(b.mark));
    for (const { mark } of starting) {
      const span = { mark, open: delimiter(mark, true), close: delimiter(mark, false) };
      written.push(span.open);
      open.push(span);
      spans.push(span);
    }
    if (parts[i]) written.push(parts[i]!);
  }
  fitDelimiters(written, spans);
  return written;
}

function endOf(parts: Piece[], from: number, mark: Mark): number {
  let end = from;
  while (has(parts[end], mark)) end += 1;
  return end;
}

/** Blanks and line breaks at the edge of formatted text stand outside it, where Quarto needs them. */
function withoutEdges(list: Piece[]): Piece[] {
  const parts = list.map((piece) => ({ ...piece }));
  for (const step of [1, -1]) {
    for (let i = step === 1 ? 0 : parts.length - 1; parts[i]; i += step) {
      if (isSpace(parts[i])) parts[i]!.marks = marksOf(parts[i]).filter((mark) => has(parts[i - step], mark));
    }
  }
  return parts;
}

/** Superscript and subscript end at a space, unless it is escaped. */
function joinScript(piece: Piece): Piece {
  const isScript = marksOf(piece).some(({ name }) => name === 'superscript' || name === 'subscript');
  return isScript && (isBlank(piece) || isLineEnd(piece)) ? { ...piece, source: '\\ ', protected: true } : piece;
}

/** Uses the other character for bold or italic where its own can't stand: `_` beside a letter, or `*` beside another `*`. */
function fitDelimiters(parts: Piece[], spans: Span[]): void {
  const places = new Map(parts.map((part, i) => [part, i]));
  // The inner ones first.
  for (const { mark, open, close } of [...spans].reverse()) {
    if (mark.name !== 'strong' && mark.name !== 'emphasis') continue;
    const [from, to] = [places.get(open)!, places.get(close)!];
    const beside = [parts[from - 1], parts[from + 1], parts[to - 1], parts[to + 1]];
    const before = (parts[from - 2]?.source ?? '') + (beside[0]?.source ?? '');
    const fits = (character: string) => !beside.some((part) => part?.delimiter && part.source.startsWith(character))
      && (character === '*' || !(endsInWord(before) || (mark.name === 'emphasis' && PLAIN_UNDERSCORE.test(before)) || startsWithWord(beside[3]?.source ?? '')));
    const own = mark.delimiter[0]!;
    const other = own === '*' ? '_' : '*';
    if (!fits(own) && fits(other)) open.source = close.source = other.repeat(mark.delimiter.length);
  }
}
