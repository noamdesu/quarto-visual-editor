// Checks that an app built without the feature `desktop-test`, as every release is, can't be controlled:
// everything that smoke.mjs controls it with is there, and has to fail. Run it on such a build.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { control } from './driver.mjs';

const home = mkdtempSync(join(tmpdir(), 'qve-uncontrolled-'));
mkdirSync(join(home, 'app'));
const { open, stop } = await control(home, home);
try {
  const app = await open([]).catch((error) => error);
  if (!(app instanceof Error)) await app.end();
  assert.ok(app instanceof Error, 'the app let a driver in');
  // Not because it crashed, which has another message. Linux's driver starts the app itself, and waits for it in vain.
  assert.match(app.message, process.platform === 'linux' ? /app up for ([5-9]|\d\d+) s/ : /timed out waiting for the (driver|debugging port)/);
  console.log(`an ordinary build refuses control: ${app.message}`);
} finally {
  await stop();
  rmSync(home, { recursive: true, force: true, maxRetries: 10 });
}
