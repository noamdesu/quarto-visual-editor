// Makes many random edits, from a new seed unless FUZZ_SEED and FUZZ_COUNT say otherwise.
import { spawnSync } from 'node:child_process';

const { status } = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', 'tests/unit/fuzz.test.ts'], {
  stdio: 'inherit',
  env: { FUZZ_SEED: `${Math.floor(Date.now() / 1000)}`, FUZZ_COUNT: '2000', ...process.env },
});
process.exit(status ?? 1);
