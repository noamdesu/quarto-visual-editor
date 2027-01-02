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
