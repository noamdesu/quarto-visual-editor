/**
 * How many milliseconds of processor time something takes: the best of three. Time on the clock would also count the waiting
 * for the checks that run beside a test.
 */
export const timeOf = (run: () => unknown): number => Math.min(...[1, 2, 3].map(() => {
  const start = process.cpuUsage();
  run();
  const { user, system } = process.cpuUsage(start);
  return (user + system) / 1000;
}));

/**
 * How many milliseconds a test may take that asks Quarto to read so many documents. It only ends a test that hangs: on Windows,
 * 200 documents took over two minutes beside Rust compiling from scratch.
 */
export const limitFor = (documents: number): number => Math.max(360_000, documents * 150);
