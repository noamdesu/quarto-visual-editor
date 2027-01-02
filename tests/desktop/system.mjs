// Drives the built app in its real window, as smoke.mjs does, for what makes it part of the system: its menu, quitting,
// files opened from the file manager, and that nothing reloads or replaces the page.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { ENGINE, callFrom, control, remove, until } from './driver.mjs';

const onMac = process.platform === 'darwin';
const home = realpathSync.native(mkdtempSync(join(tmpdir(), 'qve-system-')));
const cases = [
  { name: 'פרק א.qmd', content: 'שלום עולם\r\n', word: 'עולם', typed: ' טוב' },
  { name: 'فصل١.qmd', content: 'مرحبا بكم\n', word: 'بكم', typed: ' جميعا' },
].map((one) => ({ ...one, path: join(home, one.name), edited: one.content.replace(one.word, one.word + one.typed) }));

const files = cases.map(({ path }) => path);

async function inApp(opened, run, variables) {
  for (const { path, content } of cases) writeFileSync(path, content);
  const { open, stop, choice } = await control(home, home, variables);
  const app = await open(opened).catch(async (error) => {
    await stop();
    throw error;
  });
  const { request, type } = app;
  const js = (script, ...args) => request('POST', '/execute/sync', { script, args });
  const text = (selector) => js('return document.querySelector(arguments[0]).textContent', selector);
  const handles = () => request('GET', '/window/handles');
  const go = (handle) => request('POST', '/window', { handle });
  const find = (what, check) => until(what, async () => {
    for (const handle of await handles()) {
      await go(handle);
      if (await check().catch(() => false)) return handle;
    }
  });
  const shows = (path) => find(path, async () => (await text('#document-name')) === basename(path) && (await text('#message')) === 'Opened');
  const paragraph = () => text('p[data-kind=paragraph]');
  const edit = async ({ word, typed }) => {
    await js(`const p = document.querySelector('p[data-kind=paragraph]'); p.closest('.ProseMirror').focus();
      getSelection().collapse(p.firstChild, p.firstChild.data.indexOf(arguments[0]) + arguments[0].length)`, word);
    await type(typed);
    await until('the typing', async () => (await paragraph()).includes(word + typed));
  };
  /** The window that asks, which is then the current one. */
  const asks = () => find('the question', async () => (await text('#question')).includes('before quitting'));
  // After the reply to this request, which the end of the app would cut off.
  const answer = (label) => js(`const button = [...document.querySelectorAll('dialog button')].find((button) => button.textContent === arguments[0]);
    setTimeout(() => button.click(), 100)`, label);
  const answered = () => until('the answer', () => js('return document.querySelector("dialog") === null'));
  try {
    await run({ ...app, choice, js, text, handles, go, find, shows, paragraph, edit, asks, answer, answered });
  } finally {
    await app.end().catch((error) => console.warn(`ending the app: ${error.message}`));
    await stop();
  }
}

const parts = {
  async quit() {
    // Quitting asks in every window, and closes none before all have answered.
    await inApp(files, async ({ js, handles, go, shows, paragraph, edit, asks, answer, answered, quit, running, shortcut, find, text }) => {
      for (const one of cases) {
        one.window = await shows(one.path);
        await edit(one);
      }
      await shortcut('n', true);
      await until('a third window', async () => (await handles()).length === 3);
      const first = await (await quit(), asks());
      await answer('Discard');
      await until('the other question', async () => (await asks()) !== first);
      await answer('Cancel');
      await answered();
      assert.ok(running());
      assert.equal((await handles()).length, 3, 'Cancel left every window open');
      for (const { window, edited, path, content } of cases) {
        await go(window);
        assert.equal(await paragraph(), edited.trim());
        assert.equal(await js('return document.querySelector("#unsaved").hidden'), false);
        assert.equal(readFileSync(path, 'utf8'), content);
      }
      // What was discarded for the last attempt is asked about again.
      await quit();
      const asked = new Set();
      for (const label of ['Save', 'Save']) {
        const window = await until('a question', async () => { const now = await asks(); return !asked.has(now) && now; });
        asked.add(window);
        await answer(label);
      }
      await until('the app to end', async () => !running());
      for (const { path, edited } of cases) assert.equal(readFileSync(path, 'utf8'), edited);
    });
    await inApp(files, async ({ shows, quit, running }) => {
      for (const path of files) await shows(path);
      await quit();
      await until('an app with nothing to lose to end', async () => !running());
    });
  },
  async menu() {
    await inApp([], async ({ js, text, handles, go, shows, paragraph, edit, shortcut, openFiles, choose, choice }) => {
      await until('the window', async () => (await handles()).length === 1 && js('return document.querySelector("#open") !== null'));
      const untouched = join(home, 'אחר آخر.qmd');
      writeFileSync(untouched, 'x');
      await openFiles(files);
      for (const one of cases) {
        one.window = await shows(one.path);
        await edit(one);
        await choose('Edit', 'Undo');
        await until('the menu to undo', async () => (await paragraph()) === one.content.trim());
        await choose('Edit', 'Redo');
        await until('the menu to redo', async () => (await paragraph()) === one.edited.trim());
        await choose('File', 'Save');
        await until('the menu to save', async () => (await text('#message')) === 'Saved');
        assert.equal(readFileSync(one.path, 'utf8'), one.edited);
        const styled = (level) => until(`level ${level}`, async () => (await js(`return document.querySelector('.ProseMirror > :not([data-kind=metadata])').ariaLevel`)) === level);
        for (const [title, level] of [['Heading 1', '1'], ['Heading 6', '6'], ['Normal Text', null]]) {
          await choose('Format', 'Style', title);
          await styled(level);
        }
        assert.equal(await js('return document.querySelector("#unsaved").hidden'), true);
        // A file that wasn't opened here stays out of reach, and so does the other window's.
        for (const path of [untouched, ...files.filter((path) => path !== one.path)]) {
          for (const [command, args] of [['document_open', { path }], ['document_save', { path, text: 'x', expectedHash: '' }]]) {
            assert.match(await callFrom(js, command, args), /not opened here/);
          }
        }
        // The same call reads the file that was.
        assert.equal(await callFrom(js, 'document_open', { path: one.path }), 'done');
        const copy = join(home, `2 ${one.name}`);
        writeFileSync(choice, copy);
        await choose('File', 'Save As…');
        await until('the copy', async () => (await text('#document-name')) === basename(copy));
        assert.equal(readFileSync(copy, 'utf8'), one.edited);
        // One window for each: the menu and the page don't both act on a key.
        for (const act of [() => shortcut('n', true), () => choose('File', 'New Window')]) {
          const before = (await handles()).length;
          await go(one.window);
          await act();
          await until('a new window', async () => (await handles()).length > before);
          await new Promise((done) => setTimeout(done, 300));
          assert.equal((await handles()).length, before + 1);
        }
      }
    });
  },
  async page() {
    // The page is never loaded again, and nothing takes its place. The same attempts work where the test allows them.
    const attempts = ['location.reload()', 'location.href = "about:blank"'];
    const survives = async (js, attempt) => {
      await until('the page', () => js('window.marked = true; return document.querySelector("#open") !== null'));
      await js(`setTimeout(() => { ${attempt} }, 50)`);
      return until('the page to go', () => js('return window.marked !== true'), 1500).then(() => false, () => true);
    };
    await inApp(files, async ({ js, shows, edit, paragraph }) => {
      for (const one of cases) {
        await shows(one.path);
        await edit(one);
        for (const attempt of attempts) assert.ok(await survives(js, attempt), `${attempt} lost the page`);
        assert.equal(await paragraph(), one.edited.trim());
      }
    });
    for (const attempt of attempts) {
      await inApp([], async ({ js }) => assert.equal(await survives(js, attempt), false, `${attempt} does nothing here`), { QVE_TEST_MAY_NAVIGATE: '1' });
    }
  },
};

// Elsewhere a file manager names the files on the command line, as smoke.mjs does, and the menu is used only to quit.
if (!onMac) {
  delete parts.menu;
  console.log('left out: choosing commands in the menu, and files from Finder');
}
// All of them, or those named on the command line.
const chosen = process.argv.slice(2);
try {
  for (const name of chosen.length ? chosen : Object.keys(parts)) await parts[name]();
  console.log(`desktop system test passed on ${ENGINE}`);
} finally {
  remove(home);
}
