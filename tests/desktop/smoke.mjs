// Drives the built app in its real window, on the web engine of the system it runs on. It checks the startup
// screen, the settings round trip and persistence across a restart, then opens and saves
// the whole corpus, types into five documents, undoes and redoes the typing, moves the caret across mixed lines,
// checks the direction of paragraphs and raw lines, creates documents and saves them under new names,
// changes open files from outside, and opens and closes several windows.
// Needs an app built with the feature `desktop-test`, cargo, and the programs in tools/toolchain.mjs.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { programs } from '../../tools/toolchain.mjs';
import { ENGINE, KEYS, callFrom, control, remove, until } from './driver.mjs';

const found = programs('quarto', 'pandoc', 'typst');
// As the system itself names it: macOS has a link on the way there, and Windows may shorten it.
const home = realpathSync.native(mkdtempSync(join(tmpdir(), 'qve-desktop-')));
const tools = join(home, 'כלים أدوات');
const beside = join(tools, 'beside');
mkdirSync(beside, { recursive: true });
const onWindows = process.platform === 'win32';
// The real programs, reached through a folder with Hebrew and Arabic in its name. Windows lets only some users make links.
const place = (program, folder, name) => {
  const path = join(folder, onWindows ? `${name}.exe` : name);
  (onWindows ? copyFileSync : symlinkSync)(realpathSync(program), path);
  return path;
};
const quarto = place(found.quarto, tools, 'q2');
const pandoc = place(found.pandoc, beside, 'pandoc');
const typst = place(found.typst, beside, 'typst');

const { open, stop, choice, data } = await control(home, beside);

async function inApp(run, files = []) {
  const app = await open(files);
  const js = (script, ...args) => app.request('POST', '/execute/sync', { script, args });
  const report = (text) => until(text, () => js('return document.querySelector("#report").innerText.includes(arguments[0])', text));
  const submit = (path) => js('document.querySelector("#quarto-path").value = arguments[0]; document.querySelector("form").requestSubmit()', path);
  const text = (selector) => js('return document.querySelector(arguments[0]).textContent', selector);
  try {
    await run({ ...app, js, report, submit, text });
  } catch (error) {
    // GitHub's windows can't be looked at.
    const page = await js('return document.body.innerText.slice(0, 2000)').catch((reason) => `can't be read: ${reason.message}`);
    console.error(`The window when the test failed:\n${page}\n`);
    throw error;
  } finally {
    await app.end();
  }
}

try {
  await inApp(async ({ js, report, submit, type, shortcut }) => {
    await report('Quarto not found');
    // A text field has an undo of its own, which on macOS only the app can give it.
    for (const word of process.platform === 'darwin' ? ['/שלום', '/مرحبا'] : []) {
      const field = () => js('return document.querySelector("#quarto-path").value');
      await js('document.querySelector("#quarto-path").focus()');
      await type(word);
      await until('the path', async () => (await field()) === word);
      await until('the path to be undone', async () => (await field()) === '' || void await shortcut('z'));
    }
    await report('Bundled Latin, Hebrew and Arabic fonts are present');
    await submit(join(tools, 'missing'));
    await report('There is no file at the configured Quarto path');
    await submit(quarto);
    await report(`${quarto}\n`);
    await report(`${pandoc}\n`);
    await report(`${typst}\n`);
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
  await inApp(async ({ report, js }) => {
    await report(`${quarto}\n`);
    assert.equal(await js('return document.querySelector("#quarto-path").value'), quarto);
    await js('document.querySelector("#clear").click()');
    await report('Quarto not found');
  });
  await inApp(async ({ js, shortcut, type, text }) => {
    const save = (path, hash = '') => js(`window.saved = undefined; window.__TAURI_INTERNALS__.invoke("document_save", { path: arguments[0], text: "x", expectedHash: arguments[1] })
      .then(() => { window.saved = "saved" }, (e) => { window.saved = String(e) })`, path, hash).then(() => until('an answer', () => js('return window.saved')));
    await until('the window', () => js('return document.querySelector("#open") !== null'));
    for (const folder of ['מחקר א', 'بحث ١']) {
      const documents = join(home, folder);
      // Not `cpSync`, which on Windows gets such a folder's name wrong in Node 22.
      mkdirSync(documents);
      for (const name of readdirSync('fixtures/corpus')) copyFileSync(join('fixtures/corpus', name), join(documents, name));
      for (const name of readdirSync(documents)) {
        const path = join(documents, name);
        const before = statSync(path, { bigint: true }).ino;
        writeFileSync(choice, path);
        await shortcut('o');
        await until(`${name} to open`, async () => (await text('#document-name')) === name && (await text('#message')).startsWith('Opened'));
        await shortcut('s');
        await until(`${name} to save`, async () => (await text('#message')) === 'Saved');
        assert.notEqual(statSync(path, { bigint: true }).ino, before, `${name} was not written`);
        assert.deepEqual(readFileSync(path), readFileSync(join('fixtures/corpus', name)), `${name} changed`);
      }
      assert.equal(readdirSync(documents).length, readdirSync('fixtures/corpus').length, 'a temporary file was left behind');
    }
    // Real typing: one word in the first paragraph, in a heading or in a raw block, changes one line on disk.
    for (const [name, word, typed, block = 'p[data-kind=paragraph]'] of [
      ['fidelity-he.qmd', 'הראשונה', ' מאוד'], ['fidelity-ar.qmd', 'الأولى', ' جدا'], ['crlf-ar.qmd', 'واحدة', ' فقط'],
      ['crlf-he.qmd', 'כותרת', ' *א*', 'p[data-kind=heading]'], ['crlf-ar.qmd', 'عنوان', ' *ب*', 'p[data-kind=heading]'],
      ['fidelity-he.qmd', 'second', ' *פריט*', '[data-raw][data-kind=source]'], ['fidelity-ar.qmd', 'second', ' *بند*', '[data-raw][data-kind=source]'],
    ]) {
      const path = join(home, 'edited ערוך', name);
      mkdirSync(join(home, 'edited ערוך'), { recursive: true });
      copyFileSync(join('fixtures/corpus', name), path);
      const original = readFileSync(path, 'utf8');
      writeFileSync(choice, path);
      await shortcut('o');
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
        await shortcut('s');
        await until(`${name} to save`, async () => (await text('#message')) === 'Saved');
        assert.equal(await js('return document.querySelector("#unsaved").hidden'), true);
        assert.equal(readFileSync(path, 'utf8'), bytes);
      };
      // In a raw block it is Markdown. In a heading it is text.
      const edited = original.replace(word, word + (block.includes('heading') ? typed.replaceAll('*', '\\*') : typed));
      await savesAs(edited);
      // However many steps the typing became, undo leads back to the same bytes, and redo to the edited ones.
      const after = await shown();
      for (const [again, goal, bytes] of [[false, before, original], [true, after, edited]]) {
        await until(again ? 'redo' : 'undo', async () => (await shown()) === goal || void await shortcut('z', again));
        await savesAs(bytes);
      }
    }
    // Left moves to the next place on the screen, so it goes through a Latin word in a right-to-left line from its end
    // to its start. WebView2 still goes through it in reading order, until CORE-10.AC4 is met there. What is typed there, and at the far end of the line, lands in the file where the caret was seen.
    for (const [name, before, after, typed] of [['סמן.qmd', 'שלום ', ' עולם', ' טוב'], ['مؤشر.qmd', 'مرحبا ', ' عالم', ' جديد']]) {
      const path = join(home, name);
      const line = `${before}abc${after}`;
      writeFileSync(path, `${line}\n\n2024 ${line}\n`);
      writeFileSync(choice, path);
      await shortcut('o');
      await until(`${name} to open`, async () => (await text('#document-name')) === name && (await text('#message')).startsWith('Opened'));
      const offset = () => js(`const { anchorNode, anchorOffset } = getSelection(); const range = document.createRange();
        range.setStart(document.querySelector('p[data-kind=paragraph]'), 0); range.setEnd(anchorNode, anchorOffset); return range.toString().length`);
      await js(`const p = document.querySelector('p[data-kind=paragraph]'); p.closest('.ProseMirror').focus(); getSelection().collapse(p.firstChild, 0)`);
      const places = [0];
      const left = async () => {
        await type(KEYS.left);
        places.push(await until('the caret to move', async () => { const now = await offset(); return now !== places.at(-1) && now; }));
      };
      const [first, last] = [before.length + 1, before.length + 2];
      while (places.at(-1) !== first) await left();
      assert.deepEqual(places.filter((at) => at === first || at === last), onWindows ? [first] : [last, first], `the caret's way through the word: ${places}`);
      await type('x');
      await until('the letter', async () => (await text('p[data-kind=paragraph]')) === `${before}axbc${after}`);
      places.push(await offset());
      while (places.at(-1) !== line.length + 1) await left();
      await type(typed);
      await until('the word', async () => (await text('p[data-kind=paragraph]')).endsWith(typed));
      await shortcut('s');
      await until(`${name} to save`, async () => (await text('#message')) === 'Saved');
      assert.equal(readFileSync(path, 'utf8'), `${before}axbc${after}${typed}\n\n2024 ${line}\n`);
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
      await shortcut('o');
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
      await type(KEYS.backspace);
      await until('the direction to follow the text', async () => (await look())[0].join() === own.join());
      await shortcut('s');
      await until(`${lang}.qmd to save`, async () => (await text('#message')) === 'Saved');
      const typed = source.replace('S ', ' ');
      assert.equal(readFileSync(path, 'utf8'), typed);
      // Set by hand with the real keys, then taken away with the button.
      const [first] = typed.split('\n');
      for (const [act, dir, bytes] of [
        [() => shortcut('a', true), 'ltr', typed.replace(first, `::: {dir="ltr"}\n${first}\n:::`)], [() => shortcut('d', true), 'rtl', typed.replace(first, `::: {dir="rtl"}\n${first}\n:::`)],
        [() => js('document.querySelector("[data-direction=auto]").click()'), 'auto', typed],
      ]) {
        await act();
        await until(`the direction ${dir}`, () => js('return document.querySelector(`#direction [data-direction=${arguments[0]}]`).ariaPressed === "true"', dir));
        assert.equal((await look())[0][0], dir === 'auto' ? 'rtl' : dir);
        await shortcut('s');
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
      await shortcut('o');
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
      await shortcut('s');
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
      await type(KEYS.escape);
      await until('the choice to close', () => js('return !document.querySelector("dialog")'));
      assert.equal(await text('.ProseMirror p[data-kind=paragraph]'), word + typed);
      await shortcut('s');
      await asked('changed outside');
      await answer('Keep mine');
      await until(`${name} to save`, async () => (await text('#message')) === 'Saved');
      assert.equal(readFileSync(path, 'utf8'), source.replace(word, word + typed));
      await edit();
      writeFileSync(path, theirs);
      await shortcut('s');
      await asked('changed outside');
      await answer('Load the disk version');
      await until(`${name} to load`, async () => (await text('#message')) === 'Loaded the disk version');
      await shortcut('s');
      await until(`${name} to save`, async () => (await text('#message')) === 'Saved');
      assert.equal(readFileSync(path, 'utf8'), theirs);
      // A deleted file doesn't come back by itself, and what was typed stays.
      await edit();
      rmSync(path);
      await shortcut('s');
      await until('the refusal', async () => (await text('#error')).includes('no longer exists'));
      assert.throws(() => statSync(path));
      writeFileSync(path, theirs.replace(word, word + typed));
      await shortcut('s');
      await until(`${name} to save`, async () => (await text('#message')) === 'Saved');
    }
    // A new document is typed in at once, asks where to go, and never replaces a file without a yes.
    const record = join(data, 'saved-files.json');
    // Rust's canonical paths start with \\?\ on Windows.
    const recorded = (path) => JSON.parse(readFileSync(record, 'utf8'))[(onWindows ? '\\\\?\\' : '') + realpathSync.native(path)];
    const sha = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
    const click = (selector, i = 0) => js('document.querySelectorAll(arguments[0])[arguments[1]].click()', selector, i);
    for (const [name, word, language, i] of [['פרק א', 'שלום', 'he', 0], ['فصل١', 'مرحبا', 'ar', 1]]) {
      const folder = join(home, `חדש جديد ${language}`);
      mkdirSync(folder);
      const path = join(folder, `${name}.qmd`);
      await shortcut('n');
      await until('the caret in the body', () => js('return document.querySelector("#document-name").textContent === "Untitled" && document.activeElement.matches(".ProseMirror") && getSelection().anchorNode?.parentElement.closest("[data-raw]") === null'));
      await type(word);
      await until('the word', async () => (await text('.ProseMirror p[data-kind=paragraph]')) === word);
      // The extension is added, and a file that already has that name is left alone until the user agrees.
      writeFileSync(path, 'theirs');
      writeFileSync(choice, join(folder, name));
      const answer = async (button) => {
        await shortcut('s');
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
  await inApp(async ({ js, shortcut, type, text, request, windows, close, running }) => {
    const handles = () => request('GET', '/window/handles');
    const go = (handle) => request('POST', '/window', { handle });
    const shows = async ({ path }) => (await text('#document-name')) === basename(path) && (await text('#message')) === 'Opened';
    const find = (what, check) => until(what, async () => {
      for (const handle of await handles()) {
        await go(handle);
        if (await check()) return handle;
      }
    });
    const asks = () => js('return document.querySelector("dialog[open]") !== null');
    /** `delay`, in ms, is for an answer that closes the window: the click has to come after the reply to this request. */
    const answer = async (question, label, delay) => {
      await until(question, async () => (await text('#question')).includes(question));
      await js(`const button = [...document.querySelectorAll("dialog button")].find((button) => button.textContent === arguments[0]);
        if (arguments[1]) setTimeout(() => button.click(), arguments[1]); else button.click()`, label, delay ?? 0);
    };
    const leave = (label) => answer('before closing', label, 100);
    const add = async (word, typed) => {
      await js(`const p = document.querySelector('p[data-kind=paragraph]'); p.closest('.ProseMirror').focus();
        getSelection().collapse(p.firstChild, p.firstChild.data.indexOf(arguments[0]) + arguments[0].length)`, word);
      await type(typed);
      await until('the typing', async () => (await text('p[data-kind=paragraph]')).includes(word + typed));
    };
    const refused = (command, args) => callFrom(js, command, args);
    const missing = await find('the missing file', async () => (await text('#error')).startsWith(join(home, 'אין', 'غائب.qmd')));
    for (const one of cases) one.window = await find(one.path, () => shows(one));
    assert.equal((await handles()).length, 3);

    // The same file in a second window.
    for (const [i, { path, content, word, first, second, window }] of cases.entries()) {
      await go(window);
      const [before, nativeBefore] = [await handles(), await windows()];
      await js('document.querySelector("#new-window").click()');
      const another = await until('another window', async () => (await handles()).find((handle) => !before.includes(handle)));
      const native = await until('its native window', async () => (await windows()).find((one) => !nativeBefore.includes(one)));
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
      await shortcut('o');
      await until('the same file', () => shows({ path }));
      await shortcut('s');
      await until('a save', async () => (await text('#message')) === 'Saved');
      assert.equal(readFileSync(path, 'utf8'), content);

      await go(window);
      await add(word, first);
      await shortcut('s');
      await until('a save', async () => (await text('#message')) === 'Saved');
      const winner = content.replace(word, word + first);
      await go(another);
      await add(word, second);
      // Neither a save nor a save while closing replaces what the first window wrote.
      await shortcut('s');
      await answer('changed outside the editor', 'Cancel');
      await close(native);
      await answer('before closing', 'Save');
      await answer('changed outside the editor', 'Cancel');
      await until('the answer', async () => (await text('#message')) === 'Not saved' && !(await asks()));
      await close(native);
      await answer('before closing', 'Cancel');
      assert.ok((await text('p[data-kind=paragraph]')).includes(word + second));
      assert.equal(await js('return document.querySelector("#unsaved").hidden'), false);
      assert.equal(readFileSync(path, 'utf8'), winner);
      await close(native);
      await leave('Discard');
      await until('the window to close', async () => !(await handles()).includes(another));
      assert.equal(readFileSync(path, 'utf8'), winner);
      cases[i].saved = winner;
    }

    // Everything is closed at once: each window with changes asks for itself, and the app ends with the last one.
    for (const { word, second, window } of cases) {
      await go(window);
      await add(word, second);
    }
    for (const native of await windows()) await close(native);
    await until('the clean window to close', async () => !(await handles()).includes(missing));
    await go(hebrew.window);
    await leave('Save');
    await until('the window to close', async () => (await handles()).join() === arabic.window);
    await go(arabic.window);
    await leave('Save');
    await until('the app to end', async () => !running());
    for (const { path, saved, word, second } of cases) assert.equal(readFileSync(path, 'utf8'), saved.replace(word, word + second));
  }, ['מחקר א/פרק א.qmd', join('מחקר א', '..', 'بحث ١', 'فصل١.qmd'), 'אין/غائب.qmd']);
  console.log(`desktop smoke test passed on ${ENGINE}`);
} finally {
  await stop();
  remove(home);
}
