/** How many milliseconds something takes: the best of three, because the checks running beside a test can hold any one reading up. */
export const timeOf = (run: () => unknown): number => Math.min(...[1, 2, 3].map(() => {
  const start = performance.now();
  run();
  return performance.now() - start;
}));
