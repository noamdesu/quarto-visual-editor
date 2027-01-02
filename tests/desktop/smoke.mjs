// Starts the built app on real WebKitGTK through tauri-driver and checks the startup
// screen, the settings round trip and persistence across a restart, then opens and saves
// the whole corpus, types into five documents, undoes and redoes the typing,
// checks the direction of paragraphs and raw lines, creates documents and saves them under new names,
// changes open files from outside, and opens and closes several windows.
// Needs WebKitWebDriver, cargo, and the programs in tools/toolchain.mjs.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { env, programs } from '../../tools/toolchain.mjs';

const found = programs('quarto', 'pandoc', 'typst', 'tauriDriver');
const APP = resolve('target/debug/quarto-visual-editor');
// Already built where `cargo test` has run.
execFileSync('cargo', ['build', '--quiet', '--locked', '--package', 'qve-core', '--example', 'close-window']);
const CLOSE = resolve('target/debug/examples/close-window');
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
const driver = spawn('xvfb-run', ['-a', real(found.tauriDriver), '--port', `${PORT}`], {
  // A private config folder, a PATH with Pandoc and Typst but no Quarto, and X11 only: on a Wayland desktop
  // the window would otherwise open there instead of on the virtual display.
  env: {
    ...process.env, WAYLAND_DISPLAY: '', GDK_BACKEND: 'x11', PATH: `${beside}:/usr/bin:/bin`,
    XDG_CONFIG_HOME: join(home, 'config'), XDG_DATA_HOME: join(home, 'data'),
    QVE_TEST_CHOICE: choice,
  },
  // Paths on the app's command line start here.
  cwd: home,
  // xvfb-run puts the driver's errors on its standard output.
  stdio: ['ignore', 'inherit', 'inherit'],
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
async function session(run, args = []) {
  const { sessionId } = await wd('POST', '/session', { capabilities: { alwaysMatch: { 'tauri:options': { application: APP, args } } } });
  const js = (script, ...args) => wd('POST', `/session/${sessionId}/execute/sync`, { script, args });
  const report = (text) => until(text, () => js('return document.querySelector("#report").innerText.includes(arguments[0])', text));
  const submit = (path) => js('document.querySelector("#quarto-path").value = arguments[0]; document.querySelector("form").requestSubmit()', path);
  const ctrl = (key, shift = false) => {
    const keys = ['\ue009', ...(shift ? ['\ue008'] : []), key];
    return wd('POST', `/session/${sessionId}/actions`, { actions: [{ type: 'key', id: 'keyboard', actions: [
      ...keys.map((value) => ({ type: 'keyDown', value })), ...keys.toReversed().map((value) => ({ type: 'keyUp', value })),
    ] }] });
  };
  const type = (characters) => wd('POST', `/session/${sessionId}/actions`, { actions: [{ type: 'key', id: 'keyboard',
    actions: [...characters].flatMap((value) => [{ type: 'keyDown', value }, { type: 'keyUp', value }]) }] });
  const text = (selector) => js('return document.querySelector(arguments[0]).textContent', selector);
  const windows = (method, path = '', body) => wd(method, `/session/${sessionId}/window${path}`, body);
  let ended = false;
  const end = () => { ended = true; };
  try { await run({ js, report, submit, ctrl, type, text, windows, end }); } finally {
    // Closing the last window ended the app, and the session with it.
    if (!ended) await wd('DELETE', `/session/${sessionId}`);
  }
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
    const save = (path, hash = '') => js(`window.saved = undefined; window.__TAURI_INTERNALS__.invoke("document_save", { path: arguments[0], text: "x", expectedHash: arguments[1] })
      .then(() => { window.saved = "saved" }, (e) => { window.saved = String(e) })`, path, hash).then(() => until('an answer', () => js('return window.saved')));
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
    for (const [name, word, typed, block = 'p[data-kind=paragraph]'] of [
      ['fidelity-he.qmd', 'הראשונה', ' מאוד'], ['fidelity-ar.qmd', 'الأولى', ' جدا'], ['crlf-ar.qmd', 'واحدة', ' فقط'],
      ['fidelity-he.qmd', 'second', ' *פריט*', '[data-raw][data-kind=source]'], ['fidelity-ar.qmd', 'second', ' *بند*', '[data-raw][data-kind=source]'],
    ]) {
      const path = join(home, 'edited ערוך', name);
      mkdirSync(join(home, 'edited ערוך'), { recursive: true });
      cpSync(join('fixtures/corpus', name), path);
      const original = readFileSync(path, 'utf8');
      writeFileSync(choice, path);
      await ctrl('o');
      await until(`${name} to open`, async () => (await text('#document-name')) === name && (await text('#message')).startsWith('Opened'));
      await js(`const p = document.querySelector(arguments[1]); p.closest('.ProseMirror').focus();
        const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
        while (walker.nextNode() && !walker.currentNode.data.includes(arguments[0]));
        const node = walker.currentNode; getSelection().collapse(node, node.data.indexOf(arguments[0]) + arguments[0].length)`, word, block);
      const shown = () => text('.ProseMirror');
      const before = await shown();
      await type(typed);
      const savesAs = async (bytes) => {
        await until('the unsaved mark', () => js('return !document.querySelector("#unsaved").hidden'));
        await ctrl('s');
        await until(`${name} to save`, async () => (await text('#message')) === 'Saved');
        assert.equal(await js('return document.querySelector("#unsaved").hidden'), true);
        assert.equal(readFileSync(path, 'utf8'), bytes);
      };
      const edited = original.replace(word, word + typed);
      await savesAs(edited);
      // However many steps the typing became, undo leads back to the same bytes, and redo to the edited ones.
      const after = await shown();
      for (const [key, goal, bytes] of [['z', before, original], ['y', after, edited]]) {
        await until(`Ctrl+${key} to finish`, async () => (await shown()) === goal || void await ctrl(key));
        await savesAs(bytes);
      }
    }
    // Direction: every paragraph has its own, a raw line follows its div, and a project's language is the fallback.
    for (const [lang, script, word, height] of [['he', 'he', 'שלום', 1.72], ['ar', 'ar', 'مرحبا', 1.85]]) {
      const project = join(home, `פרויקט مشروع ${lang}`);
      mkdirSync(join(project, 'א ب'), { recursive: true });
      writeFileSync(join(project, '_quarto.yml'), `lang: ${lang}\n`);
      const path = join(project, 'א ب', `${lang}.qmd`);
      const source = `2024 — S ${word}\n\n2024\n\n[@said1978] ${word}.\n\n::: {dir='rtl'}\n[@a] Smith\n\n12\n:::\n\n- S ${word}\n`;
      writeFileSync(path, source);
      writeFileSync(choice, path);
      await ctrl('o');
      await until(`${lang}.qmd to open`, async () => (await text('#document-name')) === `${lang}.qmd` && (await text('#message')).startsWith('Opened'));
      const look = () => js(`return [...document.querySelectorAll('p[data-kind=paragraph]')].map((p) => [getComputedStyle(p).direction, p.dataset.script,
        (parseFloat(getComputedStyle(p).lineHeight) / parseFloat(getComputedStyle(p).fontSize)).toFixed(2)])`);
      const own = ['rtl', script, height.toFixed(2)];
      assert.deepEqual(await look(), [['ltr', 'la', '1.65'], own, own]);
      // Which side of its block the first letter of a raw line is on.
      const side = (word, block) => js(`const pre = document.querySelectorAll('[data-raw][data-kind=source]')[arguments[1]];
        const walker = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const at = walker.currentNode.data.indexOf(arguments[0]);
          if (at === -1) continue;
          const range = document.createRange();
          range.setStart(walker.currentNode, at);
          range.setEnd(walker.currentNode, at + 1);
          const [box, whole] = [range.getBoundingClientRect(), pre.getBoundingClientRect()];
          return box.x + box.width / 2 < whole.x + whole.width / 2 ? 'left' : 'right';
        }`, word, block);
      assert.deepEqual([await side(':::', 0), await side('Smith', 0), await side('12', 0), await side('S', 1)], ['left', 'right', 'right', 'left'], `raw lines in ${lang}`);
      await js(`const p = document.querySelector('p[data-kind=paragraph]'); p.closest('.ProseMirror').focus(); getSelection().collapse(p.firstChild, p.firstChild.data.indexOf('S') + 1)`);
      await type('\ue003');
      await until('the direction to follow the text', async () => (await look())[0].join() === own.join());
      await ctrl('s');
      await until(`${lang}.qmd to save`, async () => (await text('#message')) === 'Saved');
      const typed = source.replace('S ', ' ');
      assert.equal(readFileSync(path, 'utf8'), typed);
      // Set by hand with the real keys, then taken away with the button.
      const [first] = typed.split('\n');
      for (const [act, dir, bytes] of [
        [() => ctrl('a', true), 'ltr', typed.replace(first, `::: {dir="ltr"}\n${first}\n:::`)], [() => ctrl('d', true), 'rtl', typed.replace(first, `::: {dir="rtl"}\n${first}\n:::`)],
        [() => js('document.querySelector("[data-direction=auto]").click()'), 'auto', typed],
      ]) {
        await act();
        await until(`the direction ${dir}`, () => js('return document.querySelector(`#direction [data-direction=${arguments[0]}]`).ariaPressed === "true"', dir));
        assert.equal((await look())[0][0], dir === 'auto' ? 'rtl' : dir);
        await ctrl('s');
        await until(`${lang}.qmd to save`, async () => (await text('#message')) === 'Saved');
        assert.equal(readFileSync(path, 'utf8'), bytes);
      }
    }
    // A file that another program changes is never overwritten without an answer about that very version.
    for (const [name, word, typed, other] of [['סתירה.qmd', 'שלום', ' רב', 'אחרת'], ['تعارض.qmd', 'مرحبا', ' بكم', 'مختلفة']]) {
      const path = join(home, name);
      const source = `${word}\n\nסוף نهاية\n`;
      const theirs = `${word}\r\n\r\n${other} [@smith2020] ${word}\r\n`;
      writeFileSync(path, source);
      writeFileSync(choice, path);
      await ctrl('o');
      await until(`${name} to open`, async () => (await text('#document-name')) === name && (await text('#message')).startsWith('Opened'));
      const edit = async () => {
        await js(`const p = document.querySelector('p[data-kind=paragraph]'); p.closest('.ProseMirror').focus(); getSelection().collapse(p.firstChild, arguments[0])`, word.length);
        await type(typed);
        await until('the unsaved mark', () => js('return !document.querySelector("#unsaved").hidden'));
      };
      const asked = (question) => until(question, async () => (await text('#question')).includes(question));
      const answer = (label) => js('[...document.querySelectorAll("dialog button")].find((button) => button.textContent === arguments[0]).click()', label);
      await edit();
      writeFileSync(path, theirs);
      await ctrl('s');
      await asked('changed outside');
      assert.equal(await js('return getComputedStyle(document.querySelector("dialog"), "::backdrop").backgroundColor'), 'rgba(0, 0, 0, 0.4)');
      await answer('Compare');
      await asked('Your version');
      assert.deepEqual(await js(`return [...document.querySelectorAll('.comparison p[data-kind=paragraph]')].map((p) => getComputedStyle(p).direction)`), Array(4).fill('rtl'));
      assert.equal(await js(`return getComputedStyle(document.querySelector('.comparison bdi')).unicodeBidi`), 'isolate');
      assert.equal(readFileSync(path, 'utf8'), theirs);
      // Changed once more while the comparison is open.
      writeFileSync(path, `${theirs}${other}`);
      await answer('Keep mine');
      await asked('changed again');
      assert.equal(readFileSync(path, 'utf8'), `${theirs}${other}`);
      await type('\ue00c');
      await until('the choice to close', () => js('return !document.querySelector("dialog")'));
      assert.equal(await text('.ProseMirror p[data-kind=paragraph]'), word + typed);
      await ctrl('s');
      await asked('changed outside');
      await answer('Keep mine');
      await until(`${name} to save`, async () => (await text('#message')) === 'Saved');
      assert.equal(readFileSync(path, 'utf8'), source.replace(word, word + typed));
      await edit();
      writeFileSync(path, theirs);
      await ctrl('s');
      await asked('changed outside');
      await answer('Load the disk version');
      await until(`${name} to load`, async () => (await text('#message')) === 'Loaded the disk version');
      await ctrl('s');
      await until(`${name} to save`, async () => (await text('#message')) === 'Saved');
      assert.equal(readFileSync(path, 'utf8'), theirs);
      // A deleted file doesn't come back by itself, and what was typed stays.
      await edit();
      rmSync(path);
      await ctrl('s');
      await until('the refusal', async () => (await text('#error')).includes('no longer exists'));
      assert.throws(() => statSync(path));
      writeFileSync(path, theirs.replace(word, word + typed));
      await ctrl('s');
      await until(`${name} to save`, async () => (await text('#message')) === 'Saved');
    }
    // A new document is typed in at once, asks where to go, and never replaces a file without a yes.
    const record = join(home, 'data', JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8')).identifier, 'saved-files.json');
    const recorded = (path) => JSON.parse(readFileSync(record, 'utf8'))[realpathSync(path)];
    const sha = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
    const click = (selector, i = 0) => js('document.querySelectorAll(arguments[0])[arguments[1]].click()', selector, i);
    for (const [name, word, language, i] of [['פרק א', 'שלום', 'he', 0], ['فصل١', 'مرحبا', 'ar', 1]]) {
      const folder = join(home, `חדש جديد ${language}`);
      mkdirSync(folder);
      const path = join(folder, `${name}.qmd`);
      await ctrl('n');
      await until('the caret in the body', () => js('return document.querySelector("#document-name").textContent === "Untitled" && document.activeElement.matches(".ProseMirror") && getSelection().anchorNode?.parentElement.closest("[data-raw]") === null'));
      await type(word);
      await until('the word', async () => (await text('.ProseMirror p[data-kind=paragraph]')) === word);
      // The extension is added, and a file that already has that name is left alone until the user agrees.
      writeFileSync(path, 'theirs');
      writeFileSync(choice, join(folder, name));
      const answer = async (button) => {
        await ctrl('s');
        await until('the question', () => js('return document.querySelector("dialog[open]") !== null'));
        await click('dialog button', button);
        await until('the answer', () => js('return document.querySelector("dialog") === null'));
      };
      await answer(0);
      assert.equal(readFileSync(path, 'utf8'), 'theirs');
      assert.equal(recorded(path), undefined, 'a file the app did not write was recorded');
      // The window can't save what the user declined to replace, whatever hash it names.
      assert.match(await save(path, sha(path)), /not opened here/);
      assert.equal(readFileSync(path, 'utf8'), 'theirs');
      await answer(1);
      await until(`${name} to save`, async () => (await text('#message')) === 'Saved');
      const header = '---\nformat:\n  typst:\n    citeproc: true\n';
      assert.equal(readFileSync(path, 'utf8'), `${header}---\n\n${word}\n`);
      assert.equal(await text('#document-name'), `${name}.qmd`);
      assert.equal(recorded(path), sha(path));
      await click('#language');
      await until('the languages', () => js('return document.querySelector("dialog[open]") !== null'));
      await click('dialog button', i);
      await until('the language', async () => (await text('#message')).startsWith('Language set'));
      const other = join(folder, `${name} 2.qmd`);
      writeFileSync(choice, other);
      await click('#save-as');
      await until('the copy', async () => existsSync(other) && (await text('#message')) === 'Saved');
      assert.equal(readFileSync(other, 'utf8'), `${header}lang: ${language}\n---\n\n${word}\n`);
      assert.equal(readFileSync(path, 'utf8'), `${header}---\n\n${word}\n`);
      assert.deepEqual([recorded(path), recorded(other)], [sha(path), sha(other)]);
    }
    const untouched = join(home, 'אחר.qmd');
    writeFileSync(untouched, 'שלום');
    assert.match(await save(untouched), /not opened here/);
    assert.equal(readFileSync(untouched, 'utf8'), 'שלום');
    await js(`window.read = undefined; window.__TAURI_INTERNALS__.invoke("document_open", { path: arguments[0] })
      .then(() => { window.read = "read" }, (e) => { window.read = String(e) })`, untouched);
    assert.match(await until('an answer', () => js('return window.read')), /not opened here/);
    assert.equal(recorded(untouched), undefined);
    // The dialog plugin is for the Rust side only.
    await js('window.denied = undefined; window.__TAURI_INTERNALS__.invoke("plugin:dialog|open", { options: {} }).then(() => { window.denied = "no" }, () => { window.denied = "yes" })');
    assert.equal(await until('the refusal', () => js('return window.denied')), 'yes');
  });
  // Files from the command line, one of them missing, each in a window of its own.
  const cases = [
    { path: join(home, 'מחקר א', 'פרק א.qmd'), content: 'שָׁלוֹם עולם\r\n', word: 'עולם', first: ' טוב', second: ' רע' },
    { path: join(home, 'بحث ١', 'فصل١.qmd'), content: 'مرحبًا بكم\r\n', word: 'بكم', first: ' جميعا', second: ' هنا' },
  ];
  for (const { path, content } of cases) writeFileSync(path, content);
  const [hebrew, arabic] = cases;
  await session(async ({ js, ctrl, type, text, windows, end }) => {
    const pid = execFileSync('pgrep', ['-nf', APP], { encoding: 'utf8' }).trim();
    // The virtual display belongs to the driver, so ask the app which it is.
    const display = readFileSync(`/proc/${pid}/environ`, 'utf8').split('\0').filter((line) => /^(DISPLAY|XAUTHORITY)=/.test(line));
    const closeButton = (index) => execFileSync(CLOSE, [`${index}`], { env: { ...process.env, ...Object.fromEntries(display.map((line) => line.split(/=(.*)/s))) } });
    const handles = () => windows('GET', '/handles');
    const go = (handle) => windows('POST', '', { handle });
    const shows = async ({ path }) => (await text('#document-name')) === basename(path) && (await text('#message')) === 'Opened';
    const find = (what, check) => until(what, async () => {
      for (const handle of await handles()) {
        await go(handle);
        if (await check()) return handle;
      }
    });
    const asks = () => js('return document.querySelector("dialog[open]") !== null');
    const answer = async (question, label) => {
      await until(question, async () => (await text('#question')).includes(question));
      await js('[...document.querySelectorAll("dialog button")].find((button) => button.textContent === arguments[0]).click()', label);
    };
    const add = async (word, typed) => {
      await js(`const p = document.querySelector('p[data-kind=paragraph]'); p.closest('.ProseMirror').focus();
        getSelection().collapse(p.firstChild, p.firstChild.data.indexOf(arguments[0]) + arguments[0].length)`, word);
      await type(typed);
      await until('the typing', async () => (await text('p[data-kind=paragraph]')).includes(word + typed));
    };
    const refused = async (command, args) => {
      await js('window.refused = undefined; window.__TAURI_INTERNALS__.invoke(arguments[0], arguments[1]).then(() => { window.refused = "done" }, (e) => { window.refused = String(e) })', command, args);
      return until('an answer', () => js('return window.refused'));
    };
    const missing = await find('the missing file', async () => (await text('#error')).startsWith(join(home, 'אין', 'غائب.qmd')));
    for (const one of cases) one.window = await find(one.path, () => shows(one));
    assert.equal((await handles()).length, 3);

    // The same file in a second window. Windows are numbered in the order they were made.
    for (const [i, { path, content, word, first, second, window }] of cases.entries()) {
      await go(window);
      const before = await handles();
      await js('document.querySelector("#new-window").click()');
      const another = await until('another window', async () => (await handles()).find((handle) => !before.includes(handle)));
      await go(another);
      await until('its page', () => js('return document.querySelector("#open") !== null'));
      // It may do no more than the first one, and saves only its own files.
      for (const command of ['plugin:event|emit', 'plugin:webview|create_webview_window', 'plugin:window|destroy', 'plugin:dialog|open']) {
        assert.match(await refused(command, {}), /not allowed/, command);
      }
      for (const other of [path, cases[1 - i].path]) {
        assert.match(await refused('document_save', { path: other, text: 'x', expectedHash: '' }), /not opened here/);
        assert.match(await refused('document_open', { path: other }), /not opened here/);
      }
      writeFileSync(choice, path);
      await ctrl('o');
      await until('the same file', () => shows({ path }));
      await ctrl('s');
      await until('a save', async () => (await text('#message')) === 'Saved');
      assert.equal(readFileSync(path, 'utf8'), content);

      await go(window);
      await add(word, first);
      await ctrl('s');
      await until('a save', async () => (await text('#message')) === 'Saved');
      const winner = content.replace(word, word + first);
      await go(another);
      await add(word, second);
      // Neither a save nor a save while closing replaces what the first window wrote.
      await ctrl('s');
      await answer('changed outside the editor', 'Cancel');
      closeButton(3);
      await answer('before closing', 'Save');
      await answer('changed outside the editor', 'Cancel');
      await until('the answer', async () => (await text('#message')) === 'Not saved' && !(await asks()));
      closeButton(3);
      await answer('before closing', 'Cancel');
      assert.ok((await text('p[data-kind=paragraph]')).includes(word + second));
      assert.equal(await js('return document.querySelector("#unsaved").hidden'), false);
      assert.equal(readFileSync(path, 'utf8'), winner);
      closeButton(3);
      await answer('before closing', 'Discard');
      await until('the window to close', async () => !(await handles()).includes(another));
      assert.equal(readFileSync(path, 'utf8'), winner);
      cases[i].saved = winner;
    }

    // Everything is closed at once: each window with changes asks for itself, and the app ends with the last one.
    for (const { word, second, window } of cases) {
      await go(window);
      await add(word, second);
    }
    for (const index of [2, 1, 0]) closeButton(index);
    await until('the clean window to close', async () => !(await handles()).includes(missing));
    await go(hebrew.window);
    await answer('before closing', 'Save');
    await until('the window to close', async () => (await handles()).join() === arabic.window);
    await go(arabic.window);
    await until('the question', asks);
    end();
    await js('setTimeout(() => document.querySelector("dialog button").click(), 100)');
    await until('the app to end', async () => !existsSync(`/proc/${pid}`));
    for (const { path, saved, word, second } of cases) assert.equal(readFileSync(path, 'utf8'), saved.replace(word, word + second));
  }, ['מחקר א/פרק א.qmd', join('מחקר א', '..', 'بحث ١', 'فصل١.qmd'), 'אין/غائب.qmd']);
  console.log('desktop smoke test passed on WebKitGTK');
} finally {
  try {
    process.kill(-driver.pid);
  } catch { /* It ended by itself, and what went wrong is thrown already. */ }
  rmSync(home, { recursive: true, force: true });
}
