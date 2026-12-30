/** With more differences than this in one place, look for landmarks instead of the best match. */
const LIMIT = 1000;

/** For each item of `after`, the index of the item of `before` it was kept from, or -1 if it is new. */
export function align(before: readonly string[], after: readonly string[]): number[] {
  const kept = new Array<number>(after.length).fill(-1);
  match(0, before.length, 0, after.length);
  return kept;

  function match(from: number, to: number, start: number, end: number): void {
    while (from < to && start < end && before[from] === after[start]) kept[start++] = from++;
    while (from < to && start < end && before[to - 1] === after[end - 1]) kept[--end] = --to;
    if (from === to || start === end) return;
    if (!shortest(from, to, start, end)) landmarks(from, to, start, end);
  }

  /** The fewest insertions and deletions, by Myers's algorithm. Gives up at LIMIT. */
  function shortest(from: number, to: number, start: number, end: number): boolean {
    const height = to - from;
    const width = end - start;
    const most = Math.min(height + width, LIMIT);
    // How far into `before` each diagonal has come. Diagonal k is where i - j = k.
    const reach = new Int32Array(2 * most + 3);
    const middle = most + 1;
    const steps: Int32Array[] = [];
    const down = (row: Int32Array, centre: number, k: number, d: number) =>
      k === -d || (k !== d && row[centre + k - 1]! < row[centre + k + 1]!);
    for (let d = 0; d <= most; d += 1) {
      steps.push(reach.slice(middle - d - 1, middle + d + 2));
      for (let k = -d; k <= d; k += 2) {
        let i = down(reach, middle, k, d) ? reach[middle + k + 1]! : reach[middle + k - 1]! + 1;
        while (i < height && i - k < width && before[from + i] === after[start + i - k]) i += 1;
        reach[middle + k] = i;
        if (i < height || i - k < width) continue;
        // Walk back along the steps that led here.
        let j = i - k;
        for (let back = d; back >= 0; back -= 1) {
          const row = steps[back]!;
          const at = i - j;
          const inserted = down(row, back + 1, at, back);
          const previous = row[back + 1 + (inserted ? at + 1 : at - 1)]!;
          const first = back === 0 ? 0 : inserted ? previous : previous + 1;
          while (i > first) {
            i -= 1;
            j -= 1;
            kept[start + j] = from + i;
          }
          if (inserted) j -= 1;
          else i -= 1;
        }
        return true;
      }
    }
    return false;
  }

  /** Splits at the items found exactly once on each side, and matches what lies between them. */
  function landmarks(from: number, to: number, start: number, end: number): void {
    const once = (items: readonly string[], first: number, last: number) => {
      const found = new Map<string, number>();
      for (let i = first; i < last; i += 1) found.set(items[i]!, found.has(items[i]!) ? -1 : i);
      return found;
    };
    const old = once(before, from, to);
    // The longest run of landmarks in the same order on both sides, by patience sorting.
    interface Landmark { i: number; j: number; previous: Landmark | undefined }
    const piles: Landmark[] = [];
    for (const [item, j] of once(after, start, end)) {
      const i = old.get(item) ?? -1;
      if (i === -1 || j === -1) continue;
      let low = 0;
      for (let high = piles.length; low < high;) {
        const middle = (low + high) >> 1;
        if (piles[middle]!.i < i) low = middle + 1;
        else high = middle;
      }
      piles[low] = { i, j, previous: piles[low - 1] };
    }
    if (!piles.length) return;
    for (let mark = piles.at(-1); mark; mark = mark.previous) {
      kept[mark.j] = mark.i;
      match(mark.i + 1, to, mark.j + 1, end);
      to = mark.i;
      end = mark.j;
    }
    match(from, to, start, end);
  }
}
