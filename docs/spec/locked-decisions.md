Status: APPROVED by Noam Sellam, 2026-12-30. Coding agents may proceed, halting for review after M2b and at every milestone after that.

Amended 2026-12-30, approved by Noam Sellam: Quarto 2 is the target runtime. See Amendment 1 in runtime-pin.md.

Amended 2027-01-02, approved by Noam Sellam: decision 4 no longer limits v1 to Linux. Linux, macOS and Windows are targets, each with the Quarto installed on it. See Amendment 3 in milestones.md.

Sibling files: milestones.md (all 13 milestones, their items, entry and exit criteria, tests and review stops); backlog-summary.md (all 80 active backlog items, the CIT-04 merge, deferred items and retired criteria); citation-model.md (citations, library, citeproc, hanging indents and direction); bundle-format.md (.qmd output, round-trip rules, project layout and filters); ime-criteria.md (CORE-10 and IME composition); runtime-pin.md (runtime versions and environment); acceptance-criteria.md (complete text of every acceptance criterion).

# Locked decisions

Repackaged from the Quarto Visual Editor executable specification, version 1.0, 2026-12-30 (plan revision 5.1, backlog v1), using the bundle state updated at 12:25 on 2026-12-30. No decision, criterion or backlog content was changed. References such as "section 5.4" inside quoted text refer to sections of that source specification; their content is reproduced in this set of files. Evidence paths are provenance only; nothing in the original archive is needed.

## Locked decisions, verbatim

These decisions are non-negotiable. They are stated verbatim. They supersede any earlier backlog wording about citation processors, per-document bibliographies, or first-run execution prompts.

> 1. Citations are formatted by Quarto 2's built-in citation processor, and CSL-JSON is the canonical library format. Typst-native citations are deferred until upstream CSL-JSON support ships. BibLaTeX export is optional at P2 (LIB-06).
>
> 2. There is one global library store. Each project gets a CSL-JSON bibliography containing only the cited subset. It's written on save and refreshed at render, so the .qmd renders with plain `quarto render` outside the app.
>
> 3. R chunks run by default in live preview, with a per-document toggle to turn execution off. Before running code in a .qmd the app didn't author, it shows a one-time trust prompt as an inline banner. The choice lasts per file for the session, and nothing is written to the .qmd (CORE-11).
>
> 4. v1 uses the system Quarto inside Distrobox, with no bundling.
>
> 5. Hebrew and Arabic RTL is a hard day-one requirement.
>
> 6. Layout architecture:
>    - The Page Setup panel writes standard Quarto YAML.
>    - Named paragraph styles and direct formatting write div classes.
>    - A Lua filter and the style definitions ship as a Quarto extension inside the project, so a standalone render matches the app.
>    - Templates are Quarto format extensions or `metadata-files`.
>    - The UI uses logical start/end and inside/outside margins.
>    - Widow/orphan control and Arabic kashida are shown disabled, each with a one-line reason.

- **Precedence.** If this spec, the plan, and the backlog disagree, the locked decisions in section 3 win. After them, the active criteria in the appendix win over older wording. If a conflict remains, stop and flag it (operating rule 6).

## Decisions with dates and reasons

The source specification dates section 3 as 2026-12-30, but it does not give a separate reason statement for each locked decision. Where the bundle records supporting context, that context is given below and identified as such. No other reason has been inferred.

### 1. Quarto 2's citation processor and CSL-JSON

- **Date:** 2026-12-30.
- **Decision:** Quarto 2's built-in citation processor formats all v1 Typst citations (amended 2026-12-30; originally Pandoc citeproc). CSL-JSON is the canonical library format. Typst-native citations are deferred until upstream Typst support for CSL-JSON ships. BibLaTeX export is optional at P2 (LIB-06, deferred).
- **Reason for the amendment:** Quarto 2, the target runtime, formats citations itself and never runs Pandoc citeproc.
- **Original reason:** a separate reason for choosing Pandoc citeproc is not specified in the spec. Recorded context: the plan says Typst output uses Pandoc citeproc (`citeproc: true`), allowing standalone rendering with plain `quarto render`. Inline previews and PDFs use the same CSL rules. The deferral of Typst-native citations is explicitly tied to upstream CSL-JSON support.

- All v1 Typst citations use **Quarto 2's built-in citation processor** (citeproc: true), with **CSL-JSON** as the canonical bibliography. Inline previews and PDFs use the same CSL rules. Typst-native citation processing is deferred until upstream Typst support for CSL-JSON ships.
- In M1, M2a, M2b, and M3, new documents use format: typst and citeproc: true. On the first citation, attach the CSL-JSON bibliography and make sure citeproc: true is in effect, with a minimal metadata patch. If an existing document explicitly selects another processor, show an inline warning and an undoable action to switch.
- In M4, M6, and M7, generate and refresh the cited-subset CSL-JSON, keep live previews matching citeproc, and check citeproc: true for default and custom Typst templates.
- In M8, M9, and the deferred exports, merges, adoption, reference lists, style switching, and later exports use citeproc.
- A missing citation renders as (X?). Show an editor warning, and let the render finish successfully.
- The 21 items marked resolved:citeproc in the backlog use citeproc: CIT-02, CIT-03, CIT-05, CIT-06, CIT-07, CIT-09, CIT-11, CIT-12, LIB-06, LIB-07, LIB-08, LIB-10, LIB-11, LIB-12, LIB-14, PDF-02, PDF-06, PDF-07, PDF-08, PDF-11, CORE-03.
- **Inline flow:** typing [@ opens the non-modal picker next to the caret (CIT-01). After the user selects a source, typing continues in the same inline input, where a bare number such as 45 becomes the locator (CIT-03). The saved form is Pandoc citation syntax, for example [@said1978, p. 45].

### 2. One global library and per-project cited subsets

- **Date:** 2026-12-30.
- **Decision:** one global library store; each project gets a CSL-JSON bibliography containing only the union of references cited by that project's documents. It is written on save and refreshed at render.
- **Reason stated with the decision:** so the .qmd renders with plain `quarto render` outside the app.

- **One global library** stores canonical **CSL-JSON** records. RIS and BibTeX are import formats only. A separate identity sidecar stores internal record identity and legacy keys. The search index can be rebuilt from the library.
- **Cited subset per project:** each project gets one CSL-JSON file holding only the union of references cited by that project's documents. A standalone document is its own project. Write the file on save, and refresh it before every render. Leave out unused records and private notes. Recompute across all known documents in the project, so that saving one document keeps the others' citations. Use relative paths in the .qmd. Never overwrite a bibliography the user wrote.
- **Citekeys** are generated, stable, and hidden from the user interface (LIB-05).
- **Completeness validation (LIB-16)** runs on every library write path: RIS, BibTeX, and CSL-JSON import, manual entry, DOI lookup, and edits. Required fields by type:
  - Book: author or editor, title, issued year, publisher.
  - Article-journal: author, title, container-title, issued year, and volume or page.
  - Chapter: author, title, container-title, editor, issued year, publisher.
  - Thesis and report: author, title, issued year, publisher.
  - Webpage: title, URL, and author or publisher.
  - Article-newspaper and article-magazine: title, container-title, and issued year or accessed date.
  - Other CSL types: at least title.
  - Null values, empty arrays, and whitespace-only strings count as missing. Hebrew and Arabic values count as filled.
  - Incomplete records are saved and flagged, with each missing field shown inline. They are never dropped.
- M2a uses read-only seeded CSL-JSON records behind the library adapter. M4 replaces them with the global library.

### 3. R chunks run by default, with a toggle and the CORE-11 trust prompt

- **Date:** 2026-12-30.
- **Decision:** R chunks run by default in live preview, with a per-document toggle to turn execution off. Before running code in a .qmd the app did not author, the app shows a one-time trust prompt as an inline banner. The choice lasts per file for the session, and nothing is written to the .qmd (CORE-11).
- **Reason:** a reason for running R by default is not specified in the spec. The retired initial trust prompt was replaced, according to the backlog, "by default R execution and the separate CORE-11 consent flow". CORE-11 protects against running code in unfamiliar files (source specification, open item 10).

- Rendering uses the selected system Quarto, launched with an argument list and no shell, in the document or project directory.
- **R chunks run by default in live preview.** A per-document toggle turns execution off with --no-execute. The preference is stored in local app settings and never in the .qmd (PDF-10).
- **CORE-11 trust banner:** a .qmd the app did not author opens with chunk execution paused. The preview shows the text and an inline banner, not a blocking dialog, with the buttons Run code and Don't run. No chunk runs while the prompt is pending, including on refresh, PDF, or a project render. The choice lasts for that file until the app quits, and the file asks again after a restart. Don't run leaves the toggle off for the session; turning the toggle on later counts as consent. Nothing is written to the .qmd.
- **Authorship registry:** a persistent registry in the application data directory, keyed by canonical path, storing the SHA-256 hash of the last content saved in the app. It is updated after each in-app save, and on moves, renames, and Save As inside the app. A file moved or edited outside the app, or a different file at a registered path, is treated as unfamiliar.
- Cancellation terminates the render and its child R processes. Errors are shown without crashing the preview (PDF-12).

### 4. System Quarto in Distrobox

- **Date:** 2026-12-30.
- **Decision:** v1 uses the system Quarto inside Distrobox, with no bundling. The executable path is configurable. Use the Typst and Pandoc installed beside Quarto 2, which supplies neither.
- **Reason:** not specified in the spec.

- **Quarto:** the system Quarto inside Distrobox, with a configurable executable path. Do not bundle Quarto. Pandoc and Typst are separate installs beside it (PDF-01.AC6). The supported minimum is Quarto 2.0.56-nightly.20261229 (PDF-01.AC11).
- **Tested toolchain:** Quarto 2.0.56-nightly.20261229, Pandoc 3.15 and Typst 0.15.1. Record the tested versions in M0 and use the same baseline in CI.
- **R:** R and Rscript, knitr, and rmarkdown must be available inside the same Distrobox to execute R chunks.

### 5. RTL from day one

- **Date:** 2026-12-30.
- **Decision:** Hebrew and Arabic RTL is a hard day-one requirement. Every verification test has an RTL case. A failing RTL case blocks the milestone, except inside a non-blocking RStudio comparison.
- **Reason recorded separately:** not specified in the spec. Context in the purpose section: the editor is built for qualitative and mixed-methods scholars who write in English, Hebrew, and Arabic, often in the same document.

Use standard Pandoc attributes and Quarto metadata only:

- **Document default:** YAML lang: he or lang: ar, optionally with dir: rtl or dir: ltr. Read the same settings from _quarto.yml and from format-specific metadata.
- **Block override:** a fenced div, ::: {dir="rtl" lang="he"} … :::. Use dir="ltr" for an LTR block inside RTL content.
- **Inline override:** a bracketed span, [text]{dir="rtl" lang="ar"}, or an LTR span around an embedded English phrase. Also read heading attributes such as ## Title {dir="rtl"}.
- Accept equivalent quoted and unquoted attributes. Preserve the exact original syntax, attribute order, fences, and language tags.

**Automatic direction** is decided independently for each paragraph and each bibliography entry, from its first strong directional character. In body paragraphs, skip citations, inline code, and math. Apply the same rule to headings, list items, table cells, and footnotes. Explicit local overrides on divs, spans, and headings win. If a paragraph has no strong character, inherit the container or document direction, then the document language, and fall back to LTR. A document-level or project-level dir sets this fallback; it does not force every paragraph or bibliography entry into one direction. Code blocks, code cells, raw Typst, and math stay LTR.

**What gets written:**

- Automatic direction is presentational and writes nothing to the file.
- A new block override costs two fence lines plus any required blank lines. A new inline override adds brackets and an attribute suffix to one line. A document-wide change is one or two YAML lines.
- For a document written mainly in Hebrew or Arabic, offer the optional document-level setting, so that not every paragraph needs a wrapper.
- Write markup only when the user explicitly sets direction. Update an existing wrapper instead of nesting another. Changing text inside a wrapper leaves the wrapper untouched.
- Returning an override to automatic removes only that attribute, and removes the wrapper only if no other attributes or classes remain. Undo restores the original bytes.

- M0 defines the Tiptap/ProseMirror direction contract and the shared test harness. M1 implements it in src/editor/direction.ts. Paragraphs, headings, list items, and other text blocks get a direction attribute: auto renders as dir="auto", and explicit overrides render as dir="rtl" or dir="ltr". Extend the same contract to later block types.
- Let the browser apply Unicode Bidirectional Algorithm ordering. Put unicode-bidi: isolate on inline directional spans, citations, and inline code, so embedded Latin text, numbers, punctuation, and citations do not reorder the surrounding Hebrew or Arabic. If an embedded citation would disturb the browser's native dir="auto" detection, compute the effective direction with the precedence in 5.2 and apply it to the DOM without saving it.
- Use logical CSS properties (text-align: start, margin-inline-start, padding-inline-start) for alignment and list indentation.
- **Cursor and selection:** arrow keys move to the visually adjacent caret position across mixed-direction runs, and Shift+arrow extends the selection visually. Mouse clicks and drag selection map to visible text positions. Citations are atomic, so arrows cross them as a unit. Copy and paste keep logical Unicode order. Backspace and Delete do not separate Hebrew niqqud or Arabic combining marks from their base characters. Defer formatting and autocomplete until IME composition ends.

- **IME composition (CORE-10.AC9 to CORE-10.AC15).** Hebrew and Arabic input can arrive through an input method editor (IME), for example dead keys for niqqud and harakat through IBus or Fcitx5, although most Hebrew and Arabic Linux layouts type directly. While composition is active, between compositionstart and compositionend, the editor does not recompute block direction, does not run input rules, and does not open the citation picker or slash menu when the composing text contains the citation trigger, the bracketed citation trigger, or the slash trigger. Direction is computed once, after the text is committed, with no visible flicker. Committed text stays contiguous: a Hebrew letter with niqqud, an Arabic letter with harakat, and lam-alef are never split across text nodes or marks, and composing inside bold or italic, or next to a citation atom, leaves the mark and the atom intact. Cancelling composition leaves no partial characters in the document or the undo history, and one undo removes a whole committed word. Composition edits change only the touched lines, and composing then deleting back to the original gives a byte-identical save. Tests use synthetic composition events in Vitest/Playwright (M2a, CORE-10.AC9 to CORE-10.AC14) and real input on WebKitGTK through tauri-driver: direct keyboard input, IBus and Fcitx5 dead keys, and a CJK IME as a stress case (M2b follow-up, CORE-10.AC15).
- M1 provides Auto, RTL, and LTR controls for paragraphs. CORE-10 adds Ctrl+Shift+D for RTL and Ctrl+Shift+A for LTR.

### 6. Layout architecture

- **Date:** 2026-12-30.
- **Decision:** the six layout points listed in locked decision 6 above.
- **Reasons recorded:** Pandoc's Typst writer drops div classes and style attributes, so a Lua filter is needed. The extension lives inside the project so that plain `quarto render` outside the app gives the same PDF. Widow/orphan control and Arabic kashida are disabled because neither Quarto nor Typst offers widow/orphan control, and Arabic kashida waits on Typst issue #195. Separate reasons for the other layout points are not specified in the spec.

- **Why a filter is needed (verified by render):** Pandoc's Typst writer drops div classes, ids, key-value attributes, and style and custom-style attributes. A class or style on a div does nothing in Typst unless a Lua filter turns it into Typst.
- **Project extension (FMT-14):** the first use of a layout feature copies _extensions/editor-layout/ into the project. It contains _extension.yml, layout.lua, and the project-level style definitions in styles.yml. The extension is added to filters in _quarto.yml for a project, or in the document front matter for a standalone file. Existing filters keep their relative order. Because the extension lives in the project, plain quarto render outside the app gives the same PDF.
- **Page Setup panel (FMT-15)** writes standard Quarto YAML: papersize, margin, linestretch, columns, page-numbering, number-sections, and fonts. Margins are handled by FMT-16, line spacing by FMT-17, and page numbering by FMT-24 in the same panel.
- **Named paragraph styles (FMT-21) and direct formatting (FMT-19, FMT-20)** write div classes and attributes, for example ::: {.align-center} or ::: {.noindent}. Direct values override the named style. No layout feature inserts raw Typst into the document body.
- **Binding and mirrored margins** are emitted only through include-before-body, never include-in-header, where the template resets them. **Mixed orientation** uses #set page(flipped: true/false), never #pagebreak(flipped:), which fails.
- **Templates (FMT-27)** are Quarto format extensions or metadata-files. Applying one keeps the layout extension, its filters entry, and citeproc, and leaves the document body byte-identical.
- **The UI uses logical start/end alignment and inside/outside margins.** In RTL, start is the right edge and end is the left edge. Hebrew and Arabic documents default to right binding when mirrored margins are enabled.
- **Widow/orphan control** and **Arabic kashida justification** appear disabled, each with a one-line reason: neither Quarto nor Typst offers widow/orphan control; Arabic kashida waits on Typst issue #195, and Arabic is justified by word spacing until then.
- **Bibliography hanging indent (FMT-30):** the extension ships a Lua filter registered at: post-quarto, following the verified hang2.lua. For Typst only, it inserts #set par(hanging-indent: <value>, first-line-indent: 0em) as the first block inside an existing #refs div. If there is no #refs div but the document has citations, it appends an empty #refs div holding that rule, which citeproc then fills. A document with no citations gets no added #refs. The added #refs exists only at render time and is never written to the .qmd. Do not use #show bibliography, which never fires under citeproc.
- **Filter order:** the layout filter, the hanging-indent filter, and the RTL direction filter must work together. Check per-paragraph and per-entry direction on layout fixtures.

### 7. No Python in tooling

- **Date:** 2026-12-30 (the date of specification version 1.0, which contains this rule). The rule is operating rule 9; it is not one of the six decisions listed under section 3.
- **Decision:** write no Python in the project tooling unless a dependency requires it. Use npm, Node, shell, or Rust.
- **Reason:** not specified in the spec.

## Hard constraints

These apply to every milestone.

1. **Standard .qmd output.** Files stay standard Quarto/Pandoc Markdown. Do not invent custom syntax, including for direction, citations, or layout. Layout uses standard YAML, fenced div classes, and div attributes.
2. **Byte-identical round trip.** Opening a .qmd and saving it without edits produces a byte-identical file. This includes CRLF/LF, a UTF-8 BOM, a missing final newline, original Markdown delimiters, YAML comments, and existing Unicode bidi control characters.
3. **Edits change only the touched lines.** An edit changes only the lines of the construct the user edited, plus the minimal blank separators a newly inserted block needs, plus the minimal metadata needed to attach a generated bibliography or style. Never reformat untouched content.
4. **Standalone render.** A saved document renders with plain quarto render outside the app, with the same result as the app's PDF. The project carries its cited-subset bibliography, and, when layout is used, the layout extension.
5. **RTL.** Hebrew and Arabic right-to-left support is required from day one. Every verification test has an RTL case. A failing RTL case blocks the milestone, except inside a non-blocking RStudio comparison.

Supporting rules from the plan:

- Keep the original bytes and a source map from the first editable build (M1).
- Save atomically: write a sibling temporary file, then rename it.
- Never overwrite a bibliography the user wrote.
- Never insert Unicode bidi control characters into saved source.
- Launch Quarto with an argument list, an explicit working directory, and no shell. Restrict Tauri capabilities to the commands and files the app needs.
- For HIGH diff-risk items, keep golden diffs that show only the intended source ranges changed.

## Operating rules

1. **Work one milestone at a time, in order:** M0, M1, M2a, M2b, M3, M4, M5, M5L, M6, M7, M8, M9, M10. Do not start a milestone before the previous one is done and reviewed.
2. **A milestone is done only when** all of its verification tests pass, all earlier milestones' tests still pass (they are regression tests), and its diff-risk gate passes. Non-blocking pending checks (RStudio comparisons, FMT-17 and FMT-28 verification) are recorded but do not block.
3. **Never change a locked decision** (section 3).
4. **Never cite or implement a retired criterion.** The 18 retired IDs are listed, struck through, at the end of the appendix. Implement only criteria with status active on active items.
5. **Stop for human review at the end of M2b**, the first shippable build, **and at every milestone boundary.** Report what was built, the test results, and any flagged ambiguities, then wait.
6. **When a criterion is ambiguous, flag it instead of guessing.** Record the question and continue only with work that does not depend on the answer.
7. **Commit once per milestone**, after its tests pass.
8. Deferred items (section 8) are out of scope for v1. Do not implement them unless Noam asks.
9. Write no Python in the project tooling unless a dependency requires it. Use npm, Node, shell, or Rust.
