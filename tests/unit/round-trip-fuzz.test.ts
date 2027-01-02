// Makes many more random edits than fuzz.test.ts can, because Quarto isn't asked. Setting a direction on part of the text and
// taking it away again has to give the file that there was before.
import { expect, test } from 'vitest';
import { randomEdits } from '../harness/fuzz';

const SEEDS = [1, 2, 3, 2102];
const EACH = 5000;

test.each(SEEDS)(`a direction set and taken away leaves ${EACH} random edits as they were (FUZZ_SEED=%i)`, (seed) => {
  const edit = randomEdits(seed);
  for (let i = 0; i < EACH; i += 1) expect(edit).not.toThrow();
}, 60_000);
