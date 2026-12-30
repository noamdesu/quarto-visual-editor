Status: APPROVED by Noam Sellam, 2026-12-30. Coding agents may proceed, halting for review after M2b and at every milestone after that.

Amended 2026-12-30, approved by Noam Sellam: Quarto 2 is the target runtime. See Amendment 1 in runtime-pin.md.

Sibling files: milestones.md (all 13 milestones, their items, entry and exit criteria, tests and review stops); locked-decisions.md (locked decisions and hard constraints); backlog-summary.md (all 80 active backlog items, the CIT-04 merge, deferred items and retired criteria); citation-model.md (citations, library, citeproc, hanging indents and direction); bundle-format.md (.qmd output, round-trip rules, project layout and filters); ime-criteria.md (CORE-10 and IME composition); acceptance-criteria.md (complete text of every acceptance criterion).

# Runtime versions and environment

Repackaged from the Quarto Visual Editor executable specification, version 1.0, 2026-12-30 (plan revision 5.1, backlog v1), using the bundle state updated at 12:25 on 2026-12-30. No decision, criterion or backlog content was changed. References such as "section 5.4" inside quoted text refer to sections of that source specification; their content is reproduced in this set of files. Evidence paths are provenance only; nothing in the original archive is needed.

## Amendment 1: Quarto 2 (2026-12-30)

Approved by Noam Sellam. The target runtime changes from Quarto 1.11.10 to Quarto 2, pinned to the build below. Quarto 1.11.10 stays as a non-blocking comparison.

Changed: this file; locked decision 1; the details of locked decision 4; PDF-01.AC6, AC8, AC9 and AC11.

How to read the rest of the spec, whose text is unchanged:

- `quarto render` means `q2 render`.
- "Pandoc citeproc" and "citeproc" mean Quarto 2's built-in citation processor (its `quarto-citeproc` crate), which formats citations before Pandoc runs. Documents still set `citeproc: true`.
- The paragraph direction filter is registered at `pre-quarto`, not `post-quarto`. By `post-quarto`, Quarto 2 has already turned citations into plain text, so a Hebrew paragraph that opens with an English author's name would become LTR.
- The hanging-indent filter (FMT-30) stays at `post-quarto`. Checked on Quarto 2: at `pre-quarto` its rule does not reach the output.
- Findings recorded as "verified" were verified on 1.11.10. `docs/verification/` lists what has been checked again on Quarto 2.

Open:

- **Check in M2a:** compare Quarto 2's citation output with Pandoc citeproc across more reference types, locators and styles, in English, Hebrew and Arabic. So far only the M0 fixtures have been compared: a few references in one style.
- **LIB-06.AC4** calls `quarto pandoc`, which Quarto 2 has not implemented. Needs a decision before that item is built.

## Runtime versions

| Component | Specified or tested version | Details |
|---|---|---|
| Quarto | 2.0.56-nightly.20261229 tested, commit `611202fef5aa7b3cd6dee95cc381bab9e1777583`; that build or later supported | System install inside Distrobox, with a configurable executable path. Do not bundle Quarto. |
| Pandoc | 3.15 tested; 3.13 or later supported | Installed separately; Quarto 2 does not supply it. |
| Typst | 0.15.1 tested; 0.15.1 or later supported | Installed separately; Quarto 2 does not supply it. |
| R, Rscript, knitr, rmarkdown | Not pinned in the spec | Must be available inside the same Distrobox to execute R chunks. M0 records tested versions. |
| Tauri | Tauri 2 | Only the major version is stated. A more specific version is not pinned in the spec. |
| TypeScript | Not pinned in the spec | Named as part of the stack without a version. |
| Tiptap / ProseMirror | Not pinned in the spec | Named as part of the stack without a version. |
| Vite, npm | Not pinned in the spec | Commit package-lock.json and Cargo.lock. |
| Test tools | Not pinned in the spec | Vitest, Rust cargo test, Playwright, tauri-driver, WebKitWebDriver, xvfb, poppler-utils. |
| Fonts | Not pinned in the spec | Noto Serif Hebrew, Noto Naskh Arabic and Noto Serif; regular and bold static fonts. |

## Versions checked

Checked on 2026-12-30 (Amendment 1).

````text
$ q2 --version
q2 (quarto 2) 2.0.56-nightly.20261229

$ pandoc --version
pandoc 3.15

$ typst --version
typst 0.15.1 (9dfd3a08)
````

## Stack and environment

- **Stack:** Tauri 2, TypeScript, Vite, Tiptap/ProseMirror, and npm. Commit package-lock.json and Cargo.lock.
- **Quarto:** the system Quarto inside Distrobox, with a configurable executable path. Do not bundle Quarto. Pandoc and Typst are separate installs beside it (PDF-01.AC6). The supported minimum is Quarto 2.0.56-nightly.20261229 (PDF-01.AC11).
- **Tested toolchain:** Quarto 2.0.56-nightly.20261229, Pandoc 3.15 and Typst 0.15.1. Record the tested versions in M0 and use the same baseline in CI.
- **R:** R and Rscript, knitr, and rmarkdown must be available inside the same Distrobox to execute R chunks.
- **Development environment:** Distrobox on Bazzite Linux with an NVIDIA GeForce RTX 3060 Ti. Install build dependencies inside the container and leave the immutable Bazzite host unchanged.
  - Fedora container: webkit2gtk4.1-devel openssl-devel curl wget file libappindicator-gtk3-devel librsvg2-devel libxdo-devel gcc gcc-c++ make
  - Debian/Ubuntu container: libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-devel
  - Verify display forwarding and XDG desktop portals for native file dialogs.
- **NVIDIA note:** the app does not need the GPU. If WebKitGTK shows a blank window on NVIDIA, document WEBKIT_DISABLE_DMABUF_RENDERER=1 as an optional workaround. Do not force it by default.
- **Fonts:** bundle **Noto Serif Hebrew**, **Noto Naskh Arabic**, and **Noto Serif** (Latin text and shared numerals), all under the **SIL Open Font License 1.1**. Ship regular and bold static fonts in src-tauri/resources/fonts/ with their OFL.txt files. Use the same fonts in the editor through local @font-face rules.
- **Tests:** Vitest, Rust cargo test, and Playwright for the frontend with mocked IPC. Use tauri-driver with WebKitWebDriver (xvfb in CI) for real-desktop smoke tests, and repeat caret, selection, and IME cases there, because WebKitGTK can differ from Chromium. Check PDFs with pdftotext, pdftotext -bbox-layout, and pdffonts from poppler-utils, plus rendered-page screenshots. Linux is the primary target.
- **Single verification command:** M0 creates one command that runs the whole suite, including every earlier milestone's tests. This spec calls it npm run verify. If you choose another name, document it in the repository README.

## Fonts

- Bundle **Noto Serif Hebrew**, **Noto Naskh Arabic**, and **Noto Serif** (Latin text and shared numerals), all under the **SIL Open Font License 1.1**.
- Ship regular and bold static fonts in `src-tauri/resources/fonts/` with their OFL.txt files. Use the same fonts in the editor through local @font-face rules.

- **Fonts at render time:** make the bundled fonts available to Typst through TYPST_FONT_PATHS, keeping any existing entries, or through Quarto's font-paths option, without rewriting the user's YAML. Keep the user's chosen main font first and append the Hebrew and Arabic fallbacks. The default list is ("Noto Serif", "Noto Serif Hebrew", "Noto Naskh Arabic"). Noto Naskh Arabic must be an explicit fallback, because Typst has no built-in Arabic font.
- **Portability:** a saved document should also render correctly with standalone Quarto, using the saved bibliography and citation metadata. For automatic mixed paragraphs and bare direction attributes, M2b adds an optional **"Make RTL rendering portable"** action. It copies the filter and fonts, with licenses, into a relative project folder, and adds the filter to Typst metadata only after the user agrees. If the user declines, tell them standalone rendering may differ. Never write absolute app-installation paths into the document.

**Naskh fallback note:** Noto Naskh Arabic must be an explicit fallback. In the Hebrew citeproc fixture, whose mainfont was Noto Serif Hebrew, the Arabic bibliography entry fell back to Noto Kufi Arabic because Noto Naskh Arabic was not configured as a fallback (provenance: evidence/rtl-citeproc/). Earlier tests also found Arabic falling back to an unsuitable display font ("Oi"), or to DejaVu Sans Mono with system fonts ignored.

- PDF-11.AC2: RTL: On a system without Hebrew or Arabic fonts installed, bundled Noto Serif Hebrew, Noto Naskh Arabic, and Noto Serif produce a PDF with no missing-glyph warnings; extracted text preserves the logical Hebrew and Arabic characters, including niqqud and Arabic diacritics.
- PDF-11.AC3: RTL: A visual regression test of العربية and لا confirms connected Arabic letterforms and the lam-alef ligature; code blocks within the same document remain LTR.
- PDF-11.AC9: RTL: Typst has no built-in Arabic font. The app bundles Noto Naskh Arabic and configures it as the Arabic font or fallback, so Arabic text uses that font even when the system has no Arabic font or would otherwise choose an unsuitable fallback. The font is licensed under SIL Open Font License 1.1, which permits bundling and redistribution with software; each distributed copy includes the copyright notice and OFL text, and the font is not sold by itself.

## PDF-01 — Detect and configure system Quarto in Distrobox

Detect and validate the system Quarto installation inside Distrobox; v1 uses that installation and bundles no Quarto runtime.

- Priority: P0; effort: M; milestone: M0
- Dependencies: None
- Diff risk: LOW — Environment checks do not write to documents.

- PDF-01.AC5: RTL: The environment check reports whether the bundled Hebrew and Arabic fonts are present and readable. Removing one bundled font in a test installation displays a named warning for that font without preventing English-only editing.
- PDF-01.AC6: Quarto 2 supplies neither Pandoc nor Typst. The app checks both with --version, looking where Quarto 2 looks: QUARTO_PANDOC and QUARTO_TYPST first, then PATH. Pandoc 3.13 or later and Typst 0.15.1 or later are required; a missing, broken, or older one produces a clear message and disables rendering. No LaTeX installation is required for Typst.
- PDF-01.AC7: A configured path that is missing, non-executable, or not a valid Quarto executable produces a clear error identifying that path and offering to correct or clear it, without crashing or silently switching to another executable. A version command that hangs is terminated after 5 seconds.
- PDF-01.AC8: All renders and citation preprocessing use the same selected system Quarto executable and the Pandoc it finds; changing the configured path takes effect on the next render without restarting the app.
- PDF-01.AC9: When no custom path is configured, the app running inside Distrobox searches the container's PATH for an executable named q2 and uses the first match. The app package does not bundle or install a separate Quarto distribution.
- PDF-01.AC10: The user can configure an absolute path to a Quarto executable in settings; the configured path takes precedence over PATH and persists across restarts in app-side settings. Clearing it restores PATH detection.
- PDF-01.AC11: The app runs the selected executable with --version and displays the detected version. Quarto 2.0.56-nightly.20261229 or later is supported; an older or unparseable version produces a clear message showing the detected version and the required minimum, and disables rendering until a supported version is selected.
- PDF-01.AC12: If Quarto is not found, starting the app or clicking PDF or live preview shows a clear Quarto not found error telling the user to install Quarto inside the Distrobox container and add it to PATH, or to set its path in settings. The app does not crash, and editing and saving remain available.

## Process launch and R execution

> 3. R chunks run by default in live preview, with a per-document toggle to turn execution off. Before running code in a .qmd the app didn't author, it shows a one-time trust prompt as an inline banner. The choice lasts per file for the session, and nothing is written to the .qmd (CORE-11).

> 4. v1 uses the system Quarto inside Distrobox, with no bundling.

- Rendering uses the selected system Quarto, launched with an argument list and no shell, in the document or project directory.
- **R chunks run by default in live preview.** A per-document toggle turns execution off with --no-execute. The preference is stored in local app settings and never in the .qmd (PDF-10).
- **CORE-11 trust banner:** a .qmd the app did not author opens with chunk execution paused. The preview shows the text and an inline banner, not a blocking dialog, with the buttons Run code and Don't run. No chunk runs while the prompt is pending, including on refresh, PDF, or a project render. The choice lasts for that file until the app quits, and the file asks again after a restart. Don't run leaves the toggle off for the session; turning the toggle on later counts as consent. Nothing is written to the .qmd.
- **Authorship registry:** a persistent registry in the application data directory, keyed by canonical path, storing the SHA-256 hash of the last content saved in the app. It is updated after each in-app save, and on moves, renames, and Save As inside the app. A file moved or edited outside the app, or a different file at a registered path, is treated as unfamiliar.
- Cancellation terminates the render and its child R processes. Errors are shown without crashing the preview (PDF-12).

Launch Quarto with an argument list, an explicit working directory, and no shell. Restrict Tauri capabilities to the commands and files the app needs.

### PDF-10 — Default R execution and per-document toggle

Run R chunks by default in live preview and provide a per-document toggle to disable execution.

- Priority: P0; effort: M; milestone: M7 (partial work: M2b)
- Dependencies: PDF-02, CORE-10
- Diff risk: LOW — The per-document execution toggle is stored in app-side state and does not write to the document YAML.

- PDF-10.AC6: RTL: The execution prompt displays פרק.qmd and فصل.qmd as isolated filenames. Rendering without execution and rendering with trusted execution both preserve the same RTL direction, fonts, and Arabic shaping for non-generated prose.
- PDF-10.AC7: If an existing document specifies execute: enabled: false in its YAML and the user has not changed the app toggle, the preview respects that existing setting. If the user explicitly changes the app toggle, the app-side choice controls the preview and the existing YAML remains unchanged.
- PDF-10.AC8: Fidelity: Opening and saving an unmodified document yields byte-identical output. Changing the execution toggle changes no .qmd lines and preserves list spacing, escapes, inline footnotes, and all other source text.
- PDF-10.AC9: Opening the live preview for a document created in the app executes its {r} code chunks by default, without an execution prompt. Files opened from outside the app follow CORE-11 before any chunk runs.
- PDF-10.AC10: Each document has an Execute code toggle in the preview toolbar. Turning it off refreshes that document's preview with quarto render <file> --to typst --no-execute, runs none of its chunks, and displays that code execution is off.
- PDF-10.AC11: The toggle is stored in app-side state keyed by the document's canonical path, not in the document YAML. Reopening the document retains the saved preference, subject to CORE-11 for outside files; changing it for one document does not affect another document.
- PDF-10.AC12: Turning execution on again refreshes the preview and runs the document's R chunks. Canceling a running render does not change the toggle.
- PDF-10.AC13: The execution toggle lives only in app-side state. Toggling it off and on writes nothing to the .qmd file; a standalone quarto render therefore uses the document's own YAML settings, while the app preview uses the app-side toggle.

## Optional LaTeX

- **Optional LaTeX (deferred, PDF-08):** if it is built later, require XeLaTeX or LuaLaTeX. pdfLaTeX is not supported for RTL. Missing LaTeX must not affect Typst output.

## Verification and tooling

1. **Work one milestone at a time, in order:** M0, M1, M2a, M2b, M3, M4, M5, M5L, M6, M7, M8, M9, M10. Do not start a milestone before the previous one is done and reviewed.
2. **A milestone is done only when** all of its verification tests pass, all earlier milestones' tests still pass (they are regression tests), and its diff-risk gate passes. Non-blocking pending checks (RStudio comparisons, FMT-17 and FMT-28 verification) are recorded but do not block.
3. **Never change a locked decision** (section 3).
4. **Never cite or implement a retired criterion.** The 18 retired IDs are listed, struck through, at the end of the appendix. Implement only criteria with status active on active items.
5. **Stop for human review at the end of M2b**, the first shippable build, **and at every milestone boundary.** Report what was built, the test results, and any flagged ambiguities, then wait.
6. **When a criterion is ambiguous, flag it instead of guessing.** Record the question and continue only with work that does not depend on the answer.
7. **Commit once per milestone**, after its tests pass.
8. Deferred items (section 8) are out of scope for v1. Do not implement them unless Noam asks.
9. Write no Python in the project tooling unless a dependency requires it. Use npm, Node, shell, or Rust.

**Commands.** The plan names no test-runner commands. The commands it does name are quoted in the tests: plain quarto render, quarto render <file> --to research-typst, --no-execute, and typst --version. Run every milestone with the single verification command from M0, which must include all earlier tests. PDF checks use pdftotext, pdftotext -bbox-layout, pdffonts, and page screenshots.

M2b entry also requires system Quarto and R with knitr inside Distrobox.
