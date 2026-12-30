import { expect, test } from 'vitest';
// @ts-expect-error plain JavaScript tool
import { isSupported } from '../../tools/quarto-version.mjs';

test.each([
  ['1.11.10', false], ['q2 (quarto 2) 2.0.56-nightly.20261228', false], ['q2 (quarto 2) 2.0.56-nightly.20261229\n', true],
  ['q2 (quarto 2) 2.0.56', true], ['q2 (quarto 2) 2.0.55', false], ['2.1.0-nightly.20270101', true], ['', false], ['banana', false],
])('%s', (version, expected) => expect(isSupported(version)).toBe(expected));
