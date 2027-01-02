# quarto-visual-editor
A visual editor for Quarto documents targeting qualitative and mixed-methods scholars. RTL-first, citation-centric, Typst-backed PDF output. MIT licensed.

**Status:** M1 is built and waiting for review; the results are in [docs/verification/m1.md](docs/verification/m1.md). It checks your environment, creates and opens `.qmd` files, and lets you edit them, changing only the lines you touch. Plain paragraphs are edited as text. Everything else is a raw block, edited as its source, with a warning if it is broken. Every edit can be undone and redone. A file changed outside the editor is not overwritten: you choose which version to keep, or compare them first. Each paragraph takes its direction from its first letter, unless you or the file set one: Ctrl+Shift+D sets right-to-left and Ctrl+Shift+A left-to-right (Cmd on macOS) for the selected paragraphs or phrase, and Auto takes it away again. The document's language can be set to Hebrew or Arabic. Files named on the command line each open in a window, and so do those opened from the file manager. A window with unsaved changes asks before it closes, and quitting asks in every window before any of them closes. The app has the menus and shortcuts of its system. The app keeps a record of the files it saved in its data folder, never in the files. The plan is in [docs/spec/milestones.md](docs/spec/milestones.md).

## Set up

Every platform needs Node 22 or later, Rust, R with knitr and rmarkdown, Poppler for the render check, and on PATH:

- [Quarto 2](https://github.com/quarto-dev/q2/releases) (`q2`), 2.0.56-nightly.20261229 or later
- [Pandoc](https://pandoc.org/installing.html) 3.13 or later and [Typst](https://github.com/typst/typst/releases) 0.15.1 or later, which Quarto 2 doesn't include

The commands under "Work on it" are the same everywhere.

### On Linux (Fedora container)

```sh
sudo dnf install rust cargo clippy rustfmt webkit2gtk4.1-devel openssl-devel \
  libappindicator-gtk3-devel librsvg2-devel libxdo-devel gcc gcc-c++ make file \
  xorg-x11-server-Xvfb libXtst webkitgtk6.0 poppler-utils
cargo install tauri-driver --version '^2' --locked
npm ci
npx playwright install chromium
```

### On macOS

```sh
brew install quarto-dev/tap/q2 pandoc typst rust poppler
npm ci
npx playwright install chromium
```

### On Windows

Install these, and restart the terminal so that it sees them on PATH:

- [Visual Studio Build Tools](https://visualstudio.microsoft.com/downloads/) with "Desktop development with C++", then [Rust](https://rustup.rs). WebView2 comes with Windows 11.
- [Git](https://git-scm.com/downloads/win), [Node](https://nodejs.org) and [R](https://cran.r-project.org/bin/windows/base/), then `install.packages(c("knitr", "rmarkdown"))` in R. R's installer doesn't change PATH: add its `bin` folder, such as `C:\Program Files\R\R-4.6.2\bin`.
- The Windows zip files of Quarto 2, Pandoc, Typst and [Poppler](https://github.com/oschwartz10612/poppler-windows/releases). Unpack them and add the folders that hold `q2.exe`, `pandoc.exe`, `typst.exe` and `pdffonts.exe` to PATH.
- [Microsoft Edge WebDriver](https://developer.microsoft.com/microsoft-edge/tools/webdriver/), for the real-desktop test, in the version of the installed WebView2. Windows lists that under installed apps. Add its folder to PATH.

```sh
npm ci
npx playwright install chromium
```

The commands work from PowerShell and the Command Prompt, which knows only double quotes. Git brings the shell that starts the two hooks.

### What each platform leaves out

`npm run verify` ends with a list of what it did NOT RUN. GitHub runs the same command on Linux and Windows, in `.github/workflows/verify.yml`, for every pull request that isn't a draft, and for `main`.

## Work on it

- `npm run tauri dev` starts the app.
- `npm run verify` runs every check: licenses, lint, unit, browser, Rust, render and real-desktop tests. It runs before each push. The last line says whether it passed, and everything the checks print is in `.verify/verify.log`.
- `npm run test:desktop` builds the app and drives its real window: WebKitGTK on a virtual display on Linux, WebView2 on Windows, WKWebView on macOS. On macOS and Windows the window opens on your screen, and you can go on working. It answers for the system's file dialogs, so those are checked by hand: see [docs/verification/by-hand.md](docs/verification/by-hand.md).
- `npm run github` runs GitHub's check on the pushed commit, waits, and shows what failed. `-- --only windows` or `-- --only linux` runs one system, and `-- --desktop` only the real-window test.
- `npm run check` runs the quick ones: types, lint, formatting and unit tests. It runs before each commit.
- `npm run test:fuzz` makes 2,000 random edits and asks Quarto 2 whether the saved files say what the editor showed.
- `npm run -s quarto-read -- 'צה"ל'` shows how Quarto 2 reads a piece of Markdown. It is stricter than Pandoc. With `--outline` it shows what holds what, on one line. [docs/agents/quarto-2.md](docs/agents/quarto-2.md) lists the surprises.

`npm ci` turns the two git hooks on. The checks read these variables from the environment or from an untracked `.env.local`:

| Variable | Meaning |
|---|---|
| `QVE_QUARTO` | Quarto 2 to test with. Default: `q2` on PATH |
| `QVE_QUARTO_TOOLS` | Folders holding its Pandoc and Typst, if they aren't on PATH |
| `QVE_QUARTO1` | Optional Quarto 1, for comparison. Reported, never blocking |
| `TAURI_DRIVER` | `tauri-driver`, if it isn't on PATH. Linux only |
| `EDGE_DRIVER` | `msedgedriver`, if it isn't on PATH. Windows only |

If the window is blank on NVIDIA, try `WEBKIT_DISABLE_DMABUF_RENDERER=1`.

## Layout

- `mcp/tools.json` defines the tool surface. `src-tauri/core` implements it once.
- `src-tauri/src` exposes it to the window as Tauri commands; `qve-mcp` serves it over MCP:
  `qve-mcp --settings <file> --fonts src-tauri/resources/fonts`
- `src-tauri/src/desktop_test.rs` is what lets the real-desktop test control the app. Only the Cargo feature `desktop-test` includes it, and a release build with that feature doesn't compile. `tests/desktop/driver.mjs` has the part for each system.
- `src` is the TypeScript frontend. `src/editor/document.ts` is the document model, and `src/editor/save.ts` writes it back by copying everything that was not edited from the original text.
- `fixtures/corpus` holds byte-exact test documents; git never converts their line endings.
- `src-tauri/resources` holds the bundled fonts (SIL OFL 1.1) and the Typst direction filter.
- `docs/verification` records what was checked at the end of each milestone, how, and the known gaps.
