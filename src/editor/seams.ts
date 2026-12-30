/** Keeps blocks apart where the lines of a wrapper that stood between them are gone. */

/** Stands where a wrapper's line was. */
export const SEAM = '\0seam';

export const FENCE_FIRST = /^ {0,3}(?::{3}|`{3}|~{3})/;
export const FENCE_LAST = /(?:^|[\r\n]) {0,3}(?::{3}[^\r\n]*|`{3,}[ \t]*|~{3,}[ \t]*)$/;

export const lineCount = (gap: string) => gap.match(/\r\n|\n|\r/g)?.length ?? 0;

/** Takes the seams out. Blocks on lines next to each other would run together there, so a blank line parts them. `front` is where the front matter ends. */
export function mend(text: string, ending: string, front = -1): string {
  if (!text.includes(SEAM)) return text;
  const chunks = text.split(SEAM);
  const whole = chunks.join('');
  const isGap = (at: number) => /[ \t\r\n]/.test(whole.charAt(at));
  let mended = '';
  let done = 0;
  let seam = 0;
  for (const chunk of chunks.slice(0, -1)) {
    seam += chunk.length;
    let start = seam;
    while (isGap(start - 1)) start -= 1;
    let end = seam;
    while (isGap(end)) end += 1;
    // Two seams may stand in one gap. At the edges of the file there is nothing to part.
    if (start <= done || start === front || end === whole.length || lineCount(whole.slice(start, end)) !== 1) continue;
    const line = Math.max(whole.lastIndexOf('\n', start - 1), whole.lastIndexOf('\r', start - 1)) + 1;
    if (FENCE_LAST.test(whole.slice(line, start)) || FENCE_FIRST.test(whole.slice(end, end + 3))) continue;
    mended += whole.slice(done, start) + ending;
    done = start;
  }
  return mended + whole.slice(done);
}
