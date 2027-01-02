// The single verification command. `--quick` is what runs before each commit, `--desktop` only the real-window test.
// Independent checks run side by side; steps within a lane depend on each other or share the Cargo build lock.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { programs } from './toolchain.mjs';

/** What the real-desktop test controls the app with. macOS needs no program for it. */
const drivers = { linux: ['tauriDriver'], win32: ['edgeDriver'] }[process.platform] ?? [];
// First without the feature `desktop-test`, as releases are: nothing may control that one. Then with it.
const desktop = ['npx tauri build --debug --no-bundle', 'node tests/desktop/uncontrolled.mjs', 'npm run -s test:desktop'];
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
      ['cargo fmt --all --check', 'cargo clippy --workspace --all-targets --locked -- -D warnings',
        'cargo clippy --package quarto-visual-editor --features desktop-test --locked -- -D warnings', 'cargo test --workspace --locked --quiet',
        ...desktop],
    ],
  ],
};

const lanes = process.argv.includes('--quick') ? quick : process.argv.includes('--desktop') ? { app: desktop } : full;
try {
  programs('quarto', 'pandoc', 'typst', ...(lanes === full ? ['poppler'] : []), ...(lanes === quick ? [] : drivers));
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

/** Everything the steps print goes here. The terminal gets a summary, whose last line is the result, so a pipe can't hide a failure. */
const LOG = `.verify/${lanes === quick ? 'check' : 'verify'}.log`;
mkdirSync('.verify', { recursive: true });
writeFileSync(LOG, '');
/** How much of a failed step's output is shown. On GitHub all of it, because the log can't be reached there. */
const SHOWN_LINES = process.env.CI ? Infinity : 40;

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
      const line = `${ok ? 'ok  ' : 'FAIL'} ${((Date.now() - start) / 1000).toFixed(1).padStart(5)}s  ${lane}: ${command}`;
      console.log(line);
      writeFileSync(LOG, `${line}\n${output.trim()}\n\n`, { flag: 'a' });
      // The render check also says what it left out.
      const lines = output.trim().split('\n');
      if (!ok || lane === 'render') console.log(lines.slice(ok ? 0 : -SHOWN_LINES).join('\n').replace(/^/gm, '      '));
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
if (lanes === full) {
  const left = [
    "the system's own file dialogs, which the real-desktop test answers for (see docs/verification/by-hand.md)",
    "keys from a real keyboard, the right-click menu and the file manager's Open With (see docs/verification/by-hand.md)",
    ...(process.platform === 'linux' ? [] : ['the Rust tests of another program writing during a save, which only Linux can catch']),
    ...(process.platform === 'win32' ? ['the Rust tests of Unix permissions, links, file size limits and names that are not Unicode'] : ['the code only Windows uses']),
    ...(process.env.QVE_QUARTO1 ? [] : ['the comparison with Quarto 1, because QVE_QUARTO1 is not set']),
  ];
  console.log(`\n${left.map((what) => `NOT RUN: ${what}.`).join('\n')}`);
}
if (lanes !== full && lanes !== quick) console.log('\nNOT RUN: everything but the real-window test.');
console.log(`\nAll output: ${LOG}`);
console.log(failures.length ? `FAILED: ${failures.join('; ')}` : 'Everything passed.');
process.exit(failures.length ? 1 : 0);
