import { expect, test } from 'vitest';
// @ts-expect-error plain JavaScript tool
import { rate } from '../../tools/license-scan.mjs';

test.each([
  ['MIT', 0],
  ['MIT/Apache-2.0', 0],
  ['(MIT OR GPL-3.0-only) AND ISC', 0],
  ['Apache-2.0 WITH LLVM-exception OR MIT', 0],
  ['MPL-2.0', 1],
  ['MIT AND MPL-2.0', 1],
  ['GPL-3.0-or-later', 2],
  ['AGPL-3.0', 2],
  ['LGPL-2.1', 2],
  ['MIT AND GPL-2.0', 2],
  ['UNKNOWN', 2],
  ['SEE LICENSE IN LICENSE', 2],
])('%s', (expression, rating) => expect(rate(expression)).toBe(rating));
