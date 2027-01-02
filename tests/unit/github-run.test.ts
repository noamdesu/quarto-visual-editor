import { describe, expect, it } from 'vitest';
// @ts-expect-error a plain script, without types
import { failures } from '../../tools/github.mjs';

const line = (job: string, text: string) => `${job}\tVerify\t2027-01-02T15:36:00.6286670Z ${text}`;

describe('what a failed GitHub run shows', () => {
  it.each([['Hebrew', 'מחקר א'], ['Arabic', 'بحث ١']])('each failed check with its output, and nothing of those that passed: %s', (_, name) => {
    const log = [
      line('windows', 'ok     5.9s  app: npm run -s build'),
      line('windows', 'FAIL  77.5s  app: npm run -s test:desktop'),
      line('windows', `      Error: ENOENT, scandir '${name}'`),
      line('windows', '      \u001b[32mNode.js v22\u001b[39m'),
      line('windows', 'ok     1.0s  render: npm run -s test:render'),
      line('windows', '      quarto: q2'),
      line('linux', 'FAIL   1.0s  css: npm run -s lint:css'),
      line('linux', '      unexpected unit'),
    ].join('\n');
    expect(failures(log)).toBe([
      'windows: FAIL  77.5s  app: npm run -s test:desktop', `      Error: ENOENT, scandir '${name}'`, '      Node.js v22',
      'linux: FAIL   1.0s  css: npm run -s lint:css', '      unexpected unit',
    ].join('\n'));
  });

  it('the end of the log when something failed before the checks', () => {
    const log = Array.from({ length: 100 }, (_, i) => line('windows', `line ${i}`)).join('\n');
    const shown = failures(log).split('\n');
    expect([shown[0], shown.at(-1), shown.length]).toEqual(['windows: no check failed. Its log ends with:', 'line 99', 41]);
  });
});
