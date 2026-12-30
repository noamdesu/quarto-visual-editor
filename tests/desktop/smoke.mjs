// Starts the built app on real WebKitGTK through tauri-driver and checks the startup
// screen, the settings round trip and persistence across a restart.
// Needs WebKitWebDriver and tauri-driver (TAURI_DRIVER overrides its location).
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const APP = resolve('target/debug/quarto-visual-editor');
const PORT = 4444;
const home = mkdtempSync(join(tmpdir(), 'qve-desktop-'));
const tools = join(home, 'כלים أدوات');
mkdirSync(tools);
const beside = join(tools, 'beside');
mkdirSync(beside);
const quarto = join(tools, 'q2');
// The real programs, reached through a folder with Hebrew and Arabic in its name.
const searched = [process.env.QVE_QUARTO_TOOLS, process.env.PATH].filter(Boolean).join(':');
const real = (name) => realpathSync(execFileSync('which', [name], { encoding: 'utf8', env: { ...process.env, PATH: searched } }).trim());
symlinkSync(real(process.env.QVE_QUARTO ?? 'q2'), quarto);
for (const name of ['pandoc', 'typst']) symlinkSync(real(name), join(beside, name));

const driver = spawn('xvfb-run', ['-a', process.env.TAURI_DRIVER ?? 'tauri-driver', '--port', `${PORT}`], {
  // A private config folder, a PATH with Pandoc and Typst but no Quarto, and X11 only: on a Wayland desktop
  // the window would otherwise open there instead of on the virtual display.
  env: {
    ...process.env, WAYLAND_DISPLAY: '', GDK_BACKEND: 'x11', PATH: `${beside}:/usr/bin:/bin`,
    XDG_CONFIG_HOME: join(home, 'config'), XDG_DATA_HOME: join(home, 'data'),
  },
  stdio: ['ignore', 'ignore', 'inherit'],
  detached: true,
});

async function wd(method, path, body) {
  const response = await fetch(`http://127.0.0.1:${PORT}${path}`, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const { value } = await response.json();
  if (!response.ok) throw new Error(`${path}: ${value?.message}`);
  return value;
}
async function until(what, check) {
  const deadline = Date.now() + 15_000;
  for (;;) {
    const value = await check().catch(() => undefined);
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 100));
  }
}
async function session(run) {
  const { sessionId } = await wd('POST', '/session', { capabilities: { alwaysMatch: { 'tauri:options': { application: APP } } } });
  const js = (script, ...args) => wd('POST', `/session/${sessionId}/execute/sync`, { script, args });
  const report = (text) => until(text, () => js('return document.querySelector("#report").innerText.includes(arguments[0])', text));
  const submit = (path) => js('document.querySelector("#quarto-path").value = arguments[0]; document.querySelector("form").requestSubmit()', path);
  try { await run({ js, report, submit }); } finally { await wd('DELETE', `/session/${sessionId}`); }
}

try {
  await until('tauri-driver', () => wd('GET', '/status'));
  await session(async ({ js, report, submit }) => {
    await report('Quarto not found');
    await report('Bundled Latin, Hebrew and Arabic fonts are present');
    await submit(join(tools, 'missing'));
    await report('There is no file at the configured Quarto path');
    await submit(quarto);
    await report(`${quarto}\n`);
    await report(`${join(beside, 'pandoc')}\n`);
    await report(`${join(beside, 'typst')}\n`);
    assert.equal(await js('return document.querySelectorAll("[data-level=error]").length'), 0);
    assert.equal(await js('return document.querySelector("#report .code:nth-of-type(2)").textContent'), quarto);
    for (const [family, letter] of [['Noto Serif', 'a'], ['Noto Serif Hebrew', 'ש'], ['Noto Naskh Arabic', 'ش']]) {
      const loaded = await js('return document.fonts.load(`17px "${arguments[0]}"`, arguments[1]).then((faces) => faces.map((f) => f.status).join())', family, letter);
      assert.equal(loaded, 'loaded', `${family} did not load in the window`);
    }
    // The window may call only its declared commands.
    await js('window.__TAURI_INTERNALS__.invoke("plugin:event|emit", { event: "x" }).then(() => { window.denied = false }, () => { window.denied = true })');
    assert.equal(await until('the refusal', () => js('return "denied" in window && String(window.denied)')), 'true');
  });
  await session(async ({ report, js }) => {
    await report(`${quarto}\n`);
    assert.equal(await js('return document.querySelector("#quarto-path").value'), quarto);
    await js('document.querySelector("#clear").click()');
    await report('Quarto not found');
  });
  console.log('desktop smoke test passed on WebKitGTK');
} finally {
  process.kill(-driver.pid);
  rmSync(home, { recursive: true, force: true });
}
