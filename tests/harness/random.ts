/** Random choices that a seed repeats. Mulberry32: seeds next to each other give unrelated runs. */
export function randomFrom(seed: number) {
  let state = seed;
  const random = (below: number) => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) % below;
  };
  return { random, pick: <T>(list: readonly T[]) => list[random(list.length)]! };
}
