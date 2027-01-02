// Starts the built app and controls its real window, in the way each system allows:
// - Linux: tauri-driver and WebKitGTK's own driver, on a virtual display.
// - Windows: Edge's driver, attached to the app through WebView2's debugging port.
// - macOS has no driver. A plugin in the app answers the same requests, and the app gives itself the keys
//   as the system would (src-tauri/src/desktop_test.rs), because the plugin's move no caret.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { delimiter, join, resolve } from 'node:path';
import { programs } from '../../tools/toolchain.mjs';

const system = process.platform;
const APP = resolve('target/debug/quarto-visual-editor') + (system === 'win32' ? '.exe' : '');
export const ENGINE = { linux: 'WebKitGTK', win32: 'WebView2', darwin: 'WKWebView' }[system];
export const KEYS = { backspace: '\ue003', escape: '\ue00c', left: '\ue012' };

/**
 * Waits for the app. GitHub's Windows machine now and then stops for many seconds, and a request sent while a page loads can
 * be stuck until `ask` gives it up, so this has to outlast both.
 */
export async function until(what, check, timeout = 60_000) {
  const deadline = Date.now() + timeout;
  for (;;) {
    const value = await check().catch(() => undefined);
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 20));
  }
}
/** Calls a command of the desktop side from the page, as `request` reaches it, and returns the refusal, or "done". */
export async function callFrom(js, command, args) {
  await js('window.answer = undefined; window.__TAURI_INTERNALS__.invoke(arguments[0], arguments[1]).then(() => { window.answer = "done" }, (e) => { window.answer = String(e) })', command, args);
  return until('an answer', () => js('return window.answer'));
}
/** Windows keeps files open for a moment after their program ends. What is left behind is no reason to fail, or to hide one. */
export function remove(folder) {
  try {
    rmSync(folder, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  } catch (error) {
    console.warn(`left behind: ${error.message}`);
  }
}
/** How long to wait, in ms, for what controls the app. uncontrolled.mjs waits for it in vain. */
const CONTROL = 15_000;
const freePort = () => new Promise((done) => {
  const server = createServer().listen(0, '127.0.0.1', () => {
    const { port } = server.address();
    server.close(() => done(port));
  });
});
async function ask(port, method, path, body) {
  const response = await fetch(`http://127.0.0.1:${port}${path}`, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const { value } = await response.json();
  if (!response.ok) throw new Error(`${path}: ${value?.message}`);
  return value;
}
async function stop(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const ended = new Promise((done) => child.once('exit', done));
  child.kill();
  await ended;
}

const choiceIn = (home) => join(home, 'choice');
/** The app's environment: the answers to its dialogs, and a PATH with no Quarto. `tools` is a folder to put first on it. */
function environment(home, tools) {
  const usual = Object.entries(process.env).filter(([name]) => name.toUpperCase() !== 'PATH');
  const folders = system === 'win32' ? [join(process.env.SystemRoot, 'System32'), process.env.SystemRoot] : ['/usr/bin', '/bin'];
  return {
    ...Object.fromEntries(usual),
    PATH: [tools, ...folders].join(delimiter),
    QVE_TEST_CHOICE: choiceIn(home),
  };
}

/** The keys of WebDriver that the tests press on macOS, as AppKit has them: characters, key code and flags. */
const MAC_KEYS = {
  [KEYS.backspace]: ['\x7f', 51], [KEYS.escape]: ['\x1b', 53], [KEYS.left]: ['\uf702', 123, 0xa00000],
  a: ['a', 0], s: ['s', 1], d: ['d', 2], z: ['z', 6], y: ['y', 16], o: ['o', 31], n: ['n', 45], q: ['q', 12],
};
const [MAC_SHIFT, MAC_COMMAND] = [0x20000, 0x100000];

/** Windows and macOS have no variables for the folders in which an app keeps its data and settings. The test build has one. */
const testFolder = (home) => ({ variables: { QVE_TEST_FOLDER: join(home, 'app') }, data: join(home, 'app', 'data') });

async function controlMac(home, env, port) {
  const { variables, data } = testFolder(home);
  return {
    data,
    stop: async () => {},
    open: async (files) => {
      // Paths on the app's command line start in `home`.
      const app = spawn(APP, files, { cwd: home, env: { ...env, ...variables, TAURI_WEBDRIVER_PORT: `${port}` }, stdio: ['pipe', 'inherit', 'inherit'] });
      const request = await session(port, {}, app);
      const act = (action) => new Promise((done) => app.stdin.write(`${JSON.stringify(action)}\n`, done));
      const press = async (key, held = 0) => {
        const [characters, code, flags = 0] = MAC_KEYS[key] ?? [key, 0];
        const typed = held & MAC_SHIFT ? characters.toUpperCase() : characters;
        await act({ window: await request('GET', '/window'), key: { characters: typed, code, flags: flags | held } });
      };
      return {
        request,
        type: async (characters) => { for (const character of characters) await press(character); },
        shortcut: (key, shift) => press(key, shift ? MAC_COMMAND | MAC_SHIFT : MAC_COMMAND),
        windows: () => request('GET', '/window/handles'),
        close: (window) => act({ window, close: true }),
        quit: () => press('q', MAC_COMMAND),
        choose: async (...titles) => act({ window: await request('GET', '/window'), choose: titles }),
        openFiles: (paths) => act({ open: paths }),
        running: () => app.exitCode === null,
        end: () => stop(app),
      };
    },
  };
}

/** The system's windows, from a program of our own. */
function buildHelper() {
  // Already built where `cargo test` has run.
  execFileSync('cargo', ['build', '--quiet', '--locked', '--package', 'qve-core', '--example', 'native-window']);
  return resolve('target/debug/examples/native-window');
}
const keyboard = (request) => {
  const perform = (actions) => request('POST', '/actions', { actions: [{ type: 'key', id: 'keyboard', actions }] });
  const [down, up] = ['keyDown', 'keyUp'].map((type) => (value) => ({ type, value }));
  return {
    type: (characters) => perform([...characters].flatMap((key) => [down(key), up(key)])),
    shortcut: (key, shift) => {
      const keys = ['\ue009', ...(shift ? ['\ue008'] : []), key];
      return perform([...keys.map(down), ...keys.toReversed().map(up)]);
    },
  };
};
const nativeWindows = (helper, pid, extra = {}) => {
  const run = (...args) => execFileSync(helper, [`${pid}`, ...args], { encoding: 'utf8', env: { ...process.env, ...extra } });
  const windows = async () => run().split(/\s+/).filter(Boolean);
  return {
    windows,
    close: async (window) => void run(window),
    // In any window: the menu of each quits the whole app.
    quit: async () => void run((await windows())[0], ...(system === 'win32' ? ['File', 'Exit'] : ['Ctrl+Q'])),
  };
};

async function controlWindows(home, env, port) {
  const helper = buildHelper();
  const { variables, data } = testFolder(home);
  const driver = spawn(programs('edgeDriver').edgeDriver, [`--port=${port}`], { stdio: ['ignore', 'ignore', 'inherit'] });
  return {
    data,
    stop: () => stop(driver),
    open: async (files) => {
      const debugging = await freePort();
      const argument = `--remote-debugging-port=${debugging}`;
      const app = spawn(APP, files, {
        cwd: home,
        env: {
          ...env, ...variables,
          // The second is WebView2's own, which an ordinary build has to refuse. Run as administrator, every build does.
          QVE_TEST_BROWSER_ARGUMENTS: argument,
          WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: argument,
          // One for each start: the browser of the last one may still be ending, and keeps its own port.
          WEBVIEW2_USER_DATA_FOLDER: join(home, `webview ${debugging}`),
        },
        stdio: ['ignore', 'inherit', 'inherit'],
      });
      const address = `127.0.0.1:${debugging}`;
      try {
        await until('the debugging port', async () => (await fetch(`http://${address}/json/version`)).ok, CONTROL);
      } catch (error) {
        throw await abandon(app, error);
      }
      const request = await session(port, { browserName: 'webview2', 'ms:edgeOptions': { debuggerAddress: address } }, app);
      return { request, ...keyboard(request), ...nativeWindows(helper, app.pid), running: () => app.exitCode === null, end: () => stop(app) };
    },
  };
}

async function controlLinux(home, env, port) {
  const helper = buildHelper();
  // X11 only: on a Wayland desktop the window would otherwise open there instead of on the virtual display.
  const nativePort = await freePort();
  const driver = spawn('xvfb-run', ['-a', realpathSync(programs('tauriDriver').tauriDriver), '--port', `${port}`, '--native-port', `${nativePort}`], {
    env: { ...env, WAYLAND_DISPLAY: '', GDK_BACKEND: 'x11', XDG_CONFIG_HOME: join(home, 'config'), XDG_DATA_HOME: join(home, 'data') },
    // Paths on the app's command line start here.
    cwd: home,
    // xvfb-run puts the driver's errors on its standard output.
    stdio: ['ignore', 'inherit', 'inherit'],
    detached: true,
  });
  return {
    // Where the app itself looks for it on Linux.
    data: join(home, 'data', JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8')).identifier),
    stop: async () => {
      try {
        process.kill(-driver.pid);
      } catch { /* It ended by itself, and what went wrong is thrown already. */ }
    },
    open: async (files) => {
      const find = () => execFileSync('pgrep', ['-nf', `^${APP}`], { encoding: 'utf8' }).trim();
      // How long the app was up, for telling one that refuses control from one that crashed.
      let seconds = 0;
      const watch = setInterval(() => { try { find(); seconds += 1; } catch { /* Not there. */ } }, 1000);
      const request = await session(port, { 'tauri:options': { application: APP, args: files } })
        .catch((error) => { throw new Error(`no session, with the app up for ${seconds} s (${error.message})`); })
        .finally(() => clearInterval(watch));
      const pid = find();
      // The virtual display belongs to the driver, so ask the app which it is.
      const display = readFileSync(`/proc/${pid}/environ`, 'utf8').split('\0').filter((line) => /^(DISPLAY|XAUTHORITY)=/.test(line));
      const running = () => existsSync(`/proc/${pid}`);
      return {
        request, ...keyboard(request), ...nativeWindows(helper, pid, Object.fromEntries(display.map((line) => line.split(/=(.*)/s)))), running,
        // Closing the last window ended the app, and the session with it.
        end: async () => { if (running()) await request('DELETE', ''); },
      };
    },
  };
}

/**
 * Starts whatever controls the app on this system. `open` then starts the app with files on its command line, and gives:
 * - `request`: a WebDriver request, its path starting after the session
 * - `type` and `shortcut`: real keys, the second with Ctrl or Cmd
 * - `windows` and `close`: the system's windows, and the close button of one
 * - `quit`: Quit in the system's menu, or its shortcut
 * - `choose`: a command in the system's menu, by its titles. macOS only
 * - `openFiles`: opens files as Finder does while the app runs. macOS only: elsewhere a file manager names them on the command line
 * - `running`: whether the app still is
 * - `end`: closes the app, if it is still there
 *
 * `more` is what else the app finds in its environment. Linux's driver can't start another app after one that ended by
 * itself, so each of those needs a `control` of its own.
 *
 * The app reads the answers to its file dialogs from the file `choice`, and keeps its records in the folder `data`.
 */
export async function control(home, tools, more = {}) {
  const start = { darwin: controlMac, win32: controlWindows, linux: controlLinux }[system];
  return { ...await start(home, { ...environment(home, tools), ...more }, await freePort()), choice: choiceIn(home) };
}

/** `app` is the process, where the driver didn't start it. */
async function session(port, capabilities, app) {
  try {
    await until('the driver', () => ask(port, 'GET', '/status'), CONTROL);
    const { sessionId } = await ask(port, 'POST', '/session', { capabilities: { alwaysMatch: capabilities } });
    return (method, path, body) => ask(port, method, `/session/${sessionId}${path}`, body);
  } catch (error) {
    throw await abandon(app, error);
  }
}
/** Ends an app that can't be controlled, and returns the reason. */
async function abandon(app, error) {
  if (!app) return error;
  const crashed = app.exitCode !== null;
  await stop(app);
  return crashed ? new Error(`the app ended by itself, with code ${app.exitCode}`) : error;
}
