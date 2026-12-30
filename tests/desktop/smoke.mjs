// Starts the built app on real WebKitGTK through tauri-driver and checks the startup
// screen, the settings round trip and persistence across a restart, then opens and saves
// the whole corpus, types into five documents, and undoes and redoes the typing.
// Needs WebKitWebDriver, and the programs in tools/toolchain.mjs.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { env, programs } from '../../tools/toolchain.mjs';

const found = programs('quarto', 'pandoc', 'typst', 'tauriDriver');
const APP = resolve('target/debug/quarto-visual-editor');
const PORT = 4444;
const home = mkdtempSync(join(tmpdir(), 'qve-desktop-'));
const tools = join(home, 'כלים أدوات');
mkdirSync(tools);
const beside = join(tools, 'beside');
mkdirSync(beside);
const quarto = join(tools, 'q2');
// The real programs, reached through a folder with Hebrew and Arabic in its name.
const real = (name) => realpathSync(execFileSync('which', [name], { encoding: 'utf8', env }).trim());
symlinkSync(real(found.quarto), quarto);
for (const name of [found.pandoc, found.typst]) symlinkSync(real(name), join(beside, name));

const choice = join(home, 'choice');
const driver = spawn('xvfb-run', ['-a', found.tauriDriver, '--port', `${PORT}`], {
  // A private config folder, a PATH with Pandoc and Typst but no Quarto, and X11 only: on a Wayland desktop
  // the window would otherwise open there instead of on the virtual display.
  env: {
    ...process.env, WAYLAND_DISPLAY: '', GDK_BACKEND: 'x11', PATH: `${beside}:/usr/bin:/bin`,
    XDG_CONFIG_HOME: join(home, 'config'), XDG_DATA_HOME: join(home, 'data'),
    QVE_TEST_CHOICE: choice,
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
    await new Promise((r) => setTimeout(r, 20));
  }
}
async function session(run) {
  const { sessionId } = await wd('POST', '/session', { capabilities: { alwaysMatch: { 'tauri:options': { application: APP } } } });
  const js = (script, ...args) => wd('POST', `/session/${sessionId}/execute/sync`, { script, args });
  const report = (text) => until(text, () => js('return document.querySelector("#report").innerText.includes(arguments[0])', text));
  const submit = (path) => js('document.querySelector("#quarto-path").value = arguments[0]; document.querySelector("form").requestSubmit()', path);
  const ctrl = (key) => wd('POST', `/session/${sessionId}/actions`, { actions: [{ type: 'key', id: 'keyboard', actions: [
    { type: 'keyDown', value: '\ue009' }, { type: 'keyDown', value: key }, { type: 'keyUp', value: key }, { type: 'keyUp', value: '\ue009' },
  ] }] });
  const type = (characters) => wd('POST', `/session/${sessionId}/actions`, { actions: [{ type: 'key', id: 'keyboard',
    actions: [...characters].flatMap((value) => [{ type: 'keyDown', value }, { type: 'keyUp', value }]) }] });
  const text = (selector) => js('return document.querySelector(arguments[0]).textContent', selector);
  try { await run({ js, report, submit, ctrl, type, text }); } finally { await wd('DELETE', `/session/${sessionId}`); }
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
  await session(async ({ js, ctrl, type, text }) => {
    const save = (path) => js(`window.saved = undefined; window.__TAURI_INTERNALS__.invoke("document_save", { path: arguments[0], text: "x", expectedHash: "" })
      .then(() => { window.saved = "saved" }, (e) => { window.saved = String(e) })`, path).then(() => until('an answer', () => js('return window.saved')));
    await until('the window', () => js('return document.querySelector("#open") !== null'));
    for (const folder of ['מחקר א', 'بحث ١']) {
      const documents = join(home, folder);
      cpSync('fixtures/corpus', documents, { recursive: true });
      for (const name of readdirSync(documents)) {
        const path = join(documents, name);
        const before = statSync(path).ino;
        writeFileSync(choice, path);
        await ctrl('o');
        await until(`${name} to open`, async () => (await text('#document-name')) === name && (await text('#message')).startsWith('Opened'));
        await ctrl('s');
        await until(`${name} to save`, async () => (await text('#message')) === 'Saved');
        assert.notEqual(statSync(path).ino, before, `${name} was not written`);
        assert.deepEqual(readFileSync(path), readFileSync(join('fixtures/corpus', name)), `${name} changed`);
      }
      assert.equal(readdirSync(documents).length, readdirSync('fixtures/corpus').length, 'a temporary file was left behind');
    }
    // Real typing: one word in the first paragraph, or in a raw block, changes one line on disk.
    for (const [name, word, typed, block = 'p[data-kind]'] of [
      ['fidelity-he.qmd', 'הראשונה', ' מאוד'], ['fidelity-ar.qmd', 'الأولى', ' جدا'], ['crlf-ar.qmd', 'واحدة', ' فقط'],
      ['fidelity-he.qmd', 'second', ' *פריט*', 'pre[data-kind=source]'], ['fidelity-ar.qmd', 'second', ' *بند*', 'pre[data-kind=source]'],
    ]) {
      const path = join(home, 'edited ערוך', name);
      mkdirSync(join(home, 'edited ערוך'), { recursive: true });
      cpSync(join('fixtures/corpus', name), path);
      const original = readFileSync(path, 'utf8');
      writeFileSync(choice, path);
      await ctrl('o');
      await until(`${name} to open`, async () => (await text('#document-name')) === name && (await text('#message')).startsWith('Opened'));
      await js(`const p = document.querySelector(arguments[1]); p.closest('.ProseMirror').focus();
        const node = p.firstChild; getSelection().collapse(node, node.data.indexOf(arguments[0]) + arguments[0].length)`, word, block);
      const shown = () => text('.ProseMirror');
      const before = await shown();
      await type(typed);
      await until('the unsaved mark', () => js('return !document.querySelector("#unsaved").hidden'));
      await ctrl('s');
      await until(`${name} to save`, async () => (await text('#message')) === 'Saved');
      assert.equal(await js('return document.querySelector("#unsaved").hidden'), true);
      assert.equal(readFileSync(path, 'utf8'), original.replace(word, word + typed));
      // However many steps the typing became, undo leads back to the same bytes, and redo to the edited ones.
      const after = await shown();
      for (const [key, goal, bytes] of [['z', before, original], ['y', after, original.replace(word, word + typed)]]) {
        await until(`Ctrl+${key} to finish`, async () => (await shown()) === goal || void await ctrl(key));
        await until('the unsaved mark', () => js('return !document.querySelector("#unsaved").hidden'));
        await ctrl('s');
        await until(`${name} to save`, async () => (await text('#message')) === 'Saved');
        assert.equal(readFileSync(path, 'utf8'), bytes);
      }
    }
    const untouched = join(home, 'אחר.qmd');
    writeFileSync(untouched, 'שלום');
    assert.match(await save(untouched), /not opened here/);
    assert.equal(readFileSync(untouched, 'utf8'), 'שלום');
    // The dialog plugin is for the Rust side only.
    await js('window.denied = undefined; window.__TAURI_INTERNALS__.invoke("plugin:dialog|open", { options: {} }).then(() => { window.denied = "no" }, () => { window.denied = "yes" })');
    assert.equal(await until('the refusal', () => js('return window.denied')), 'yes');
  });
  console.log('desktop smoke test passed on WebKitGTK');
} finally {
  process.kill(-driver.pid);
  rmSync(home, { recursive: true, force: true });
}
