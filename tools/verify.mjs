// The single verification command. `--quick` is what runs before each commit. Independent checks run side by side; steps
// within a lane depend on each other or share the Cargo build lock.
import { spawn } from 'node:child_process';
import { programs } from './toolchain.mjs';

// tauri-driver has no macOS support, so the real-desktop run needs Linux.
const desktop = process.platform !== 'darwin';
const quick = {
  css: ['npm run -s lint:css'],
  types: ['npx tsc --noEmit'],
  rust: ['cargo fmt --all --check'],
  unit: ['npx vitest run --reporter=dot'],
};
const full = {
  licenses: ['npm run -s licenses'],
  css: ['npm run -s lint:css'],
  unit: ['npx vitest run --reporter=dot'],
  render: ['npm run -s test:render'],
  app: [
    'npm run -s build',
    [
      'npx playwright test --reporter=dot',
      ['cargo fmt --all --check', 'cargo clippy --workspace --all-targets --locked -- -D warnings', 'cargo test --workspace --locked --quiet',
        'npx tauri build --debug --no-bundle', ...(desktop ? ['npm run -s test:desktop'] : [])],
    ],
  ],
};

const lanes = process.argv.includes('--quick') ? quick : full;
try {
  programs('quarto', 'pandoc', 'typst', ...(lanes === full && desktop ? ['tauriDriver'] : []));
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const failures = [];
function step(lane, command) {
  const start = Date.now();
  return new Promise((done) => {
    const child = spawn(command, { shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('close', (code) => {
      const ok = code === 0;
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${((Date.now() - start) / 1000).toFixed(1).padStart(5)}s  ${lane}: ${command}`);
      if (!ok || lane === 'render' || lane === 'licenses') console.log(output.trim().replace(/^/gm, '      '));
      if (!ok) failures.push(command);
      done(ok);
    });
  });
}
/** Runs steps in order and stops at a failure. An array inside a lane is a set of parallel branches. */
async function sequence(lane, steps) {
  for (const s of steps) {
    const ok = Array.isArray(s)
      ? (await Promise.all(s.map((branch) => sequence(lane, [branch].flat())))).every(Boolean)
      : await step(lane, s);
    if (!ok) return false;
  }
  return true;
}

await Promise.all(Object.entries(lanes).map(([lane, steps]) => sequence(lane, steps)));
console.log(failures.length ? `\n${failures.length} failed:\n  ${failures.join('\n  ')}` : '\nEverything passed.');
if (lanes === full && !desktop) console.log('NOT RUN: the real-desktop test, which needs Linux. Run `npm run verify` there before merging.');
process.exit(failures.length ? 1 : 0);
