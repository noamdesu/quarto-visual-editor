Status: APPROVED by Noam Sellam, 2026-12-30. Coding agents may proceed, halting for review after M2b and at every milestone after that.

Sibling files: milestones.md (all 13 milestones, their items, entry and exit criteria, tests and review stops); locked-decisions.md (locked decisions and hard constraints); backlog-summary.md (all 80 active backlog items, the CIT-04 merge, deferred items and retired criteria); citation-model.md (citations, library, citeproc, hanging indents and direction); ime-criteria.md (CORE-10 and IME composition); runtime-pin.md (runtime versions and environment); acceptance-criteria.md (complete text of every acceptance criterion).

# Specification bundle, document output and project format

Repackaged from the Quarto Visual Editor executable specification, version 1.0, 2026-12-30 (plan revision 5.1, backlog v1), using the bundle state updated at 12:25 on 2026-12-30. No decision, criterion or backlog content was changed. References such as "section 5.4" inside quoted text refer to sections of that source specification; their content is reproduced in this set of files. Evidence paths are provenance only; nothing in the original archive is needed.

## Original specification bundle

The source of this Markdown set is the specification bundle `quarto-editor-spec/`. Its paths are relative to that folder. This Markdown set makes the content available without that bundle.

| Bundle content | What it contains | Relationship |
|---|---|---|
| quarto-editor-spec.md | The executable specification, version 1.0, 2026-12-30: purpose, hard constraints, locked decisions, stack, architecture, operating rules, 13 milestones, deferred items, verified facts and open items. | The main specification. It cites acceptance criteria by ID. It was built from plan revision 5.1 and backlog v1. |
| acceptance-criteria.md | Generated appendix with the full text of every acceptance criterion, grouped by completion milestone, followed by deferred items, merged CIT-04 and retired criteria. | The authoritative wording of the criteria. Generated from backlog/backlog-v1.json. |
| plan/sequenced-plan.md | Milestone plan revision 5.1. | Defines milestone order, placement, shared rules and verification tests. |
| backlog/backlog-v1.json | Backlog v1 as JSON: 80 active items and merged CIT-04, with explicit criterion IDs and statuses. | Authoritative backlog data. |
| backlog/backlog-v1.md | Readable backlog and its change history. | Readable form of the backlog. |
| backlog/ac-id-map.md | Map of changed, new and retired criterion IDs. | Bookkeeping. Where it disagrees with the JSON, the JSON wins. |
| research/ | Competitive matrix (`matrix.md`, `matrix.csv`, `matrix.json`), `narrative.md`, `friction-addendum.md` and `layout-addendum.md`. | Background for priorities, RStudio comparisons and layout findings. |
| evidence/ | Render fixtures, filters, PDFs, images and fonts: citeproc-hanging-indent, fmt-17-line-spacing, fmt-28-landscape, fonts, layout-test, rtl-citeproc, rtl-override and rtl-test. | Provenance for the verified facts in specification section 9.1. |
| tools/ | Node scripts `check.mjs` and `generate-appendix.mjs`, plus `tools/work/` with the parsed milestone mapping. | Checks the specification and regenerates the acceptance-criteria appendix. |

- **Precedence.** If this spec, the plan, and the backlog disagree, the locked decisions in section 3 win. After them, the active criteria in the appendix win over older wording. If a conflict remains, stop and flag it (operating rule 6).

## How a coding agent should consume these Markdown files

The source specification does not describe this Markdown redistribution. The reading guidance in this paragraph is therefore packaging guidance only: start with locked decisions and the operating rules, then work through milestones.md in order, using the topic files for citations, file formats, IME and runtime details, and acceptance-criteria.md for the full authoritative criterion text.

| This file set | Content from the source specification |
|---|---|
| milestones.md | Sections 2, 6, 7, 8 and 10, plus full criteria |
| locked-decisions.md | Sections 2, 3, 5 and 6 |
| backlog-summary.md | Backlog items and section 8 |
| citation-model.md | Sections 5.2 and 5.4–5.6, citation and library criteria, sections 9.1 and 10 |
| bundle-format.md | Sections 2, 5 and 6, plus fidelity and project criteria |
| ime-criteria.md | Section 5.3 and CORE-10 |
| runtime-pin.md | Section 4 and runtime criteria |
| acceptance-criteria.md | The complete acceptance-criteria appendix |

For numbered references inside quoted text, the source sections are: 1 Purpose and users; 2 Hard constraints; 3 Locked decisions; 4 Stack and environment; 5 Architecture; 6 Operating rules; 7 Milestones; 8 Deferred items; 9 Verified facts and evidence; 10 Open items.

### Operating rules (from the specification)

1. **Work one milestone at a time, in order:** M0, M1, M2a, M2b, M3, M4, M5, M5L, M6, M7, M8, M9, M10. Do not start a milestone before the previous one is done and reviewed.
2. **A milestone is done only when** all of its verification tests pass, all earlier milestones' tests still pass (they are regression tests), and its diff-risk gate passes. Non-blocking pending checks (RStudio comparisons, FMT-17 and FMT-28 verification) are recorded but do not block.
3. **Never change a locked decision** (section 3).
4. **Never cite or implement a retired criterion.** The 18 retired IDs are listed, struck through, at the end of the appendix. Implement only criteria with status active on active items.
5. **Stop for human review at the end of M2b**, the first shippable build, **and at every milestone boundary.** Report what was built, the test results, and any flagged ambiguities, then wait.
6. **When a criterion is ambiguous, flag it instead of guessing.** Record the question and continue only with work that does not depend on the answer.
7. **Commit once per milestone**, after its tests pass.
8. Deferred items (section 8) are out of scope for v1. Do not implement them unless Noam asks.
9. Write no Python in the project tooling unless a dependency requires it. Use npm, Node, shell, or Rust.

## .qmd output and round-trip fidelity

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

### Document model

- Keep the original file bytes and a source map from each editable construct to its source range. Serialize by patching only the ranges the user changed (CORE-01, CORE-02).
- Parse Quarto constructs: YAML front matter, fenced divs and callouts, spans and attributes, citations, cross-references, shortcodes, code cells, raw blocks, math, footnotes, tables, and images. Keep unsupported constructs as opaque, editable source instead of rewriting them (CORE-02).
- Source mode shows the exact raw file, with paragraph-aware direction, and does not change bytes (CORE-04).
- Front-matter edits are surgical: change only the edited key, and keep comments, quoting, and key order (CORE-06).
- New documents use format: typst and citeproc: true (CORE-03).

### Direction encoding in .qmd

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

### Generated files and settings that are not written into the .qmd

- Automatic direction is presentational and writes nothing to the file.
- The R execution toggle is stored in local app settings, never in the .qmd. The CORE-11 trust choice also writes nothing to the .qmd.
- A #refs div added by the hanging-indent filter exists only at render time and is never written to the .qmd.
- Apply the direction filter and font settings through render-time configuration without rewriting the user's .qmd to enable RTL.
- Never write absolute app-installation paths into the document.
- New documents use `format: typst` and `citeproc: true`. On the first citation, attach the CSL-JSON bibliography and make sure `citeproc: true` is in effect, with a minimal metadata patch.

### Full fidelity criteria

#### CORE-01 — Lossless, minimal-diff .qmd serializer

Preserve the original source of every unchanged part of a .qmd file and rewrite only the ranges the user edits.

- Priority: P0; effort: L; milestone: M3 (partial work: M1)
- Dependencies: None
- Diff risk: HIGH — Central serialization layer; any normalization here would rewrite whole documents.

- CORE-01.AC1: A corpus of at least 30 .qmd files includes CRLF and LF files, a UTF-8 BOM, a file without a final newline, tabs, trailing spaces, hard line breaks, YAML comments, mixed list markers, both emphasis styles, tables, and Quarto-specific constructs; for every file, opening and saving without edits yields a byte-identical file.
- CORE-01.AC2: Editing one paragraph changes only that paragraph's affected lines: replacing one word in a hard-wrapped paragraph changes only the line containing that word and preserves all other line breaks.
- CORE-01.AC3: A fixture using _italic_, __bold__, * and + bullets, ordered lists starting at 3., pipe tables with uneven spacing, {.note #id key="v"} attributes, and YAML comments retains each of those forms when an unrelated paragraph is edited.
- CORE-01.AC4: Scripted sequences of edits, undo, and redo produce the same saved bytes as the corresponding restored document state; undoing all edits to the originally opened state restores the original bytes.
- CORE-01.AC5: Parsing a corpus file into the editor model and serializing that model without edits yields the original bytes, even after ten repeated parse-and-serialize cycles.
- CORE-01.AC6: A fixture containing - one and * two with a single space after each marker, literal characters such as snake_case and # inside C#, an inline footnote ^[note], a fenced code block without attributes, and the reference link [site][ref] saves byte-identically without edits; editing an unrelated paragraph preserves all of these constructs.
- CORE-01.AC7: RTL: The round-trip corpus includes Hebrew text with niqqud, Arabic text with diacritics, existing U+200F and U+2067 characters, lang: he, dir: rtl, directional divs, and spans. Opening and saving preserves every byte; changing one word in such a paragraph changes only that line and adds no directional markup.
- CORE-01.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, open and save the fixture, then edit one word in its first paragraph. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### CORE-02 — Quarto-aware parsing and opaque preservation

Parse Pandoc Markdown and Quarto constructs into the editor model while keeping unsupported constructs as intact raw nodes.

- Priority: P0; effort: L; milestone: M3 (partial work: M1)
- Dependencies: CORE-01
- Diff risk: HIGH — Parser misidentification can escape, drop, or rewrite valid Quarto syntax.

- CORE-02.AC1: A fixture containing callouts, nested ::: divs, {r} and {python} code cells, @fig-x, {{< meta title >}}, footnotes, inline and display math, and raw ```{=typst} blocks is recognized with each construct's source range matching the fixture.
- CORE-02.AC2: An unsupported construct, such as a custom fenced div or an unrecognized shortcode, appears as an editable raw node with a distinct visual marker and saves back to its exact original text.
- CORE-02.AC3: Inside code cells, inline code, and math, the text @smith2020, **x**, and ::: remains literal and is not parsed as a citation, bold text, or a div.
- CORE-02.AC4: Typing literal characters such as _, *, [, and # into a new paragraph saves text that Quarto renders as those same literal characters, using escaping only where required; unrelated existing text gains no escapes.
- CORE-02.AC5: An unclosed fenced div or malformed front matter opens with a warning and does not lose any source bytes on save.
- CORE-02.AC6: Reference links such as [site][ref] and their definition [ref]: https://example.com remain reference links and are not converted to inline links; inline footnotes ^[note] remain inline footnotes.
- CORE-02.AC7: RTL: The parser recognizes ::: {dir='rtl'}, [English]{dir=ltr}, ## כותרת {dir="rtl"}, and document dir metadata, preserving equivalent quoting styles. In שָׁלוֹם [@smith2020] مرحبًا, every parsed citation and text range maps back to the exact original substring.
- CORE-02.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, parse the fixture and edit one word in its first paragraph. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### CORE-03 — Create, open, and save local documents

Create, open, save, and save-as .qmd documents through the Tauri desktop app.

- Priority: P0; effort: M; milestone: M3 (partial work: M1)
- Dependencies: CORE-01, CORE-02, CORE-10
- Diff risk: LOW — File lifecycle could add or change metadata or line endings when saving as.

- CORE-03.AC1: Creating a new document writes a minimal UTF-8 header with format.typst.citeproc: true, expressed as format: followed by nested typst: and citeproc: true keys; the cursor starts in the body.
- CORE-03.AC2: Cmd/Ctrl+O opens a chosen existing .qmd file, and opening the same file from a second window or via the operating system loads its exact contents.
- CORE-03.AC3: Cmd/Ctrl+S saves through an atomic write: a simulated failure during the write leaves the previous file intact.
- CORE-03.AC4: Save As to a different folder writes a new file; if relative image or bibliography paths would break, the user is offered a choice between keeping the original text and rewriting the affected references, and only those references change.
- CORE-03.AC5: Closing a document with unsaved changes prompts to save, discard, or cancel; cancel leaves the document open with its edits.
- CORE-03.AC6: RTL: Creating, opening, saving, and saving as פרק א.qmd and فصل١.qmd preserves Unicode filenames and content. The document settings offer Hebrew and Arabic as document languages; choosing Hebrew on a document without language metadata adds only lang: he, while declining leaves the document unchanged.
- CORE-03.AC7: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, save the fixture and then edit one word in its first paragraph. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### CORE-04 — Visual and source editing modes

Let the user switch between the visual editor and a raw .qmd source editor.

- Priority: P0; effort: M; milestone: M3
- Dependencies: CORE-01, CORE-02, CORE-05, CORE-10
- Diff risk: MED — Switching modes can trigger a full re-serialization if the visual model is treated as the sole source.

- CORE-04.AC1: Cmd/Ctrl+Shift+F4 toggles visual and source mode (and Cmd/Ctrl+Alt+/ is an alternative), and the source mode displays the exact text that would currently be saved, including generated citekeys, with a note that this is the raw file.
- CORE-04.AC2: The cursor stays in the corresponding paragraph when switching; for a cursor in the third paragraph, switching to source and back returns to the third paragraph.
- CORE-04.AC3: Editing a single line in source mode and switching back changes only that line in the saved file.
- CORE-04.AC4: Syntax highlighting in source mode distinguishes YAML front matter, code cells, citations, cross-references, divs, and shortcodes.
- CORE-04.AC5: Undo history remains available across mode switches, and one undo reverses the latest edit made in either mode.
- CORE-04.AC6: RTL: Source mode displays Hebrew and Arabic paragraphs according to their detected or explicit direction without changing bytes. Placing the caret after שָׁלוֹם in a mixed line and switching visual → source → visual maps back to the same logical character offset, within the precision of an atomic citation boundary.
- CORE-04.AC7: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, switch to source mode and back, then edit one word in its first paragraph. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### CORE-05 — Unified undo and redo

Provide document undo and redo with sensible grouping for editor actions.

- Priority: P0; effort: S; milestone: M3 (partial work: M1, M2a)
- Dependencies: CORE-01
- Diff risk: LOW — Undo must restore original source spellings, not equivalent normalized Markdown.

- CORE-05.AC1: Cmd/Ctrl+Z undoes and Cmd/Ctrl+Shift+Z redoes; Ctrl+Y also redoes on Windows and Linux.
- CORE-05.AC2: Inserting a multi-item citation, pasting a formatted excerpt, or inserting a callout is undone by a single undo, restoring the exact previous bytes.
- CORE-05.AC3: A restored citation or emphasis originally written as _text_ returns as _text_, even if the default serialization uses *text*.
- CORE-05.AC4: Undoing back to the last saved state clears the unsaved-changes indicator.
- CORE-05.AC5: Performing a new edit after undo clears the redo stack.
- CORE-05.AC6: RTL: Typing مرحبًا, applying a manual RTL override, and inserting a Latin citation are separate undo steps where the actions are separate transactions; undoing each step restores the exact bytes and logical caret position, and redoing restores the edited bytes.
- CORE-05.AC7: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, edit one word, undo the edit, and redo it. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### CORE-06 — Minimal front-matter metadata editing

Edit common document settings while preserving YAML formatting and comments.

- Priority: P0; effort: M; milestone: M3 (partial work: M2a)
- Dependencies: CORE-01, CORE-02, CORE-10
- Diff risk: HIGH — YAML round-tripping commonly reorders keys, changes quotes, and drops comments.

- CORE-06.AC1: Given front matter with # draft comment, title: 'Study', author: Jane, and format: typst, changing the title to Fieldwork changes only the title value and retains single quotes where valid.
- CORE-06.AC2: Adding bibliography: paper.references.json to a document without that field appends exactly one line before the closing ---; a document without front matter gets a new front-matter block and its body remains unchanged.
- CORE-06.AC3: Setting toc: true for Typst when format is the scalar typst converts only the format field into a mapping with typst: {toc: true} in block form; every other front-matter line remains unchanged.
- CORE-06.AC4: Invalid YAML disables structured metadata editing, shows the parse error with its line number, and leaves the original YAML available in source mode.
- CORE-06.AC5: Saving the metadata panel without changing any field writes no changes.
- CORE-06.AC6: RTL: Changing only document direction to RTL in front matter containing # note, lang: he, and title: 'Study' adds dir: rtl without changing other lines. Selecting automatic for that document removes only the dir field; Arabic metadata values display RTL in their input fields.
- CORE-06.AC7: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, change only the document title. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### CORE-08 — External file change detection

Detect changes made to an open .qmd file outside the editor and prevent silent overwrites.

- Priority: P1; effort: M; milestone: M10 (partial work: M1)
- Dependencies: CORE-03, CORE-05, CORE-10, CORE-01
- Diff risk: MED — Reloading or merging external changes can overwrite or reserialize unrelated content.

- CORE-08.AC1: If an unmodified open document changes on disk, the editor reloads it and places the cursor at the same character offset if that text is unchanged, or at the nearest unchanged paragraph otherwise.
- CORE-08.AC2: If both the editor and disk contain changes, the editor shows a non-destructive choice to keep local changes, load the disk version, or compare them; Cmd/Ctrl+S does not silently overwrite the disk version.
- CORE-08.AC3: Saving from the editor itself does not trigger a false external-change warning.
- CORE-08.AC4: Reloading an externally changed file can be undone, and saving the reloaded file without edits retains its exact bytes.
- CORE-08.AC5: If the file is deleted externally, the editor keeps the open content and offers to save it to a new location.
- CORE-08.AC6: RTL: An external change to an Arabic paragraph appears in the conflict comparison with that paragraph displayed RTL and Latin citations isolated. Accepting the external version preserves its exact bytes, and the restored caret maps to the correct logical position in mixed text.
- CORE-08.AC7: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, reload an external one-word edit and save. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

## Project layout

The following diagram collects only the locations named in the specification.

````text
project/
  _quarto.yml                         # filters includes editor-layout; existing filters keep relative order
  <document>.qmd                      # standard Quarto Markdown; relative paths to its bibliography
  <project-directory>.references.json # one shared CSL-JSON bibliography of the cited subset
  _extensions/
    editor-layout/
      _extension.yml
      layout.lua
      styles.yml                      # project-level named paragraph styles
      (hanging-indent filter)         # shipped by the extension; filename not specified in the spec

standalone/
  paper.qmd                           # registers editor-layout in its own front matter
  paper.references.json
  _extensions/editor-layout/          # same extension, when layout is used

application/
  src-tauri/resources/filters/rtl.lua # bundled render-time direction filter
  src-tauri/resources/fonts/          # regular and bold static Noto fonts with OFL.txt

application data directory/
  global CSL-JSON library             # filename not specified in the spec
  identity sidecar                    # filename not specified in the spec
  CORE-11 authorship registry
  search index                        # rebuildable from the library
````

- Name and location of the relative project folder used by "Make RTL rendering portable": not specified in the spec.
- Filename of the production hanging-indent filter: not specified in the spec. The specification says the extension ships a Lua filter following hang2.lua.
- Exact ordering among the layout filter, the hanging-indent filter and the RTL direction filter: not specified in the spec. They must work together.
- Full schema of styles.yml: not specified in the spec. The verified test file below shows only the fields used in that test.
- Contents of the production _extension.yml: not specified in the spec.

### Layout extension rules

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

### Per-project CSL-JSON bibliography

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

#### LIB-07 — Generate cited-subset CSL-JSON bibliography

Generate one deterministic CSL-JSON bibliography per project containing only the references cited by that project's documents, drawing them from the global library.

- Priority: P0; effort: L; milestone: M4 (partial work: M2a)
- Dependencies: LIB-01, LIB-05
- Diff risk: LOW — The project bibliography is separate from the .qmd file; deterministic ordering and formatting limit its Git diffs to actual changes, and unchanged citations produce no diff.

- LIB-07.AC1: Generating from the global CSL-JSON library writes one project-relative .json file; each object contains id equal to the cited record's stable citekey, a CSL type, and mapped bibliographic fields. The same generated data feeds the live preview and Quarto.
- LIB-07.AC3: Generating twice produces byte-identical output; changing one cited record changes only that record's generated data, and unchanged content does not rewrite the file.
- LIB-07.AC4: If the destination contains a bibliography file not generated by the editor, generation refuses to overwrite it and reports the conflict; any conversion warnings are reported per record without altering the global library.
- LIB-07.AC5: A corpus document with format.typst.citeproc: true resolves every citation through the generated .json file using Pandoc citeproc; generation never creates a .bib file.
- LIB-07.AC6: Editing or deleting a project's derived CSL-JSON file does not change the global library; regenerating recreates identical output.
- LIB-07.AC7: RTL: Generated CSL-JSON preserves Hebrew and Arabic author, title, and container-title fields and maps RIS LA values he and ar to language. JSON output is UTF-8-compatible and preserves logical character order; private notes remain excluded.
- LIB-07.AC8: Given a global library containing A, B, C, and D, a project whose documents cite A and B produces a bibliography containing exactly A and B: no uncited entry is present, and no cited key available in the global library is missing. Include citations in footnotes, included files, and nocite metadata; exclude cross-references and text inside code. A cited key missing from the global library is reported as a warning under CIT-10.
- LIB-07.AC9: Saving a project after adding a citation to C adds C to its bibliography; saving after removing the last citation to A removes A. In a multi-document project, a reference remains while any saved document in that project still cites it; removing the final citation writes an empty JSON array [].
- LIB-07.AC10: A Quarto project uses one shared bibliography at its root, named after the project directory, such as project.references.json; a standalone paper.qmd is treated as its own project and uses paper.references.json. The bibliography is written atomically whenever the document is saved and refreshed before rendering.
- LIB-07.AC11: With the app closed, running plain quarto render paper.qmd in the saved project directory produces a PDF whose citations and bibliography come from the project's CSL-JSON file, without access to the global library.
- LIB-07.AC12: Output is UTF-8 without a BOM, uses LF line endings and two-space indentation, and ends with one newline. Entries are sorted by id using ascending Unicode code-point order; object keys are sorted lexicographically at every nesting level, while arrays within a record retain their existing order. No timestamps are written. Saving or rendering again with unchanged citations and metadata produces no Git diff and does not change the file's modification time.
- LIB-07.AC13: CSL-JSON output copies the cited records' public bibliographic fields from the global library; unknown fields other than private notes are preserved, and journal articles, books, chapters, theses, reports, conference papers, web pages, and interviews retain their CSL types.

#### LIB-08 — Attach the project bibliography on first citation

Connect a document to its generated CSL-JSON bibliography when the user inserts the first citation.

- Priority: P0; effort: M; milestone: M4 (partial work: M2a)
- Dependencies: CORE-06, LIB-07, CORE-10, CORE-01
- Diff risk: MED — Adds YAML metadata to the document; must preserve existing bibliography and project settings.

- LIB-08.AC1: Inserting the first citation into a new standalone document named paper.qmd prepares the generated CSL-JSON bibliography; saving writes paper.references.json containing the cited references and adds only bibliography: paper.references.json for the bibliography metadata. A document in a multi-document Quarto project references that project's single shared CSL-JSON bibliography. No .bib file is created.
- LIB-08.AC2: Inserting a second citation from the same library makes no further front-matter changes.
- LIB-08.AC3: If the document inherits a compatible generated bibliography from _quarto.yml, no document-level bibliography field is added.
- LIB-08.AC4: If the document already declares an external bibliography, the editor preserves it and offers to import it or append the generated bibliography to the existing list; it never silently replaces the existing path.
- LIB-08.AC5: For a new standalone document targeting Typst, the first save or citation ensures format.typst.citeproc: true unless an equivalent effective citeproc setting already exists. Opening an existing document leaves its metadata unchanged; if that document does not use citeproc, the editor offers the explicit conversion in PDF-07.
- LIB-08.AC6: Undoing the first citation restores the document's original front matter exactly.
- LIB-08.AC7: RTL: Inserting the first citation into פרק.qmd or فصل.qmd creates a relative CSL-JSON bibliography with the same Unicode basename and adds only the bibliography metadata. Existing lang: he, lang: ar, and dir fields remain byte-identical.
- LIB-08.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, insert the first citation into a copy of the fixture without bibliography metadata. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- LIB-08.AC9: Saving a second document in the same Quarto project links it to the same project CSL-JSON bibliography, using a path relative to that document; both documents' citations are included in that file.

### Direction filter and fonts

**Explicit direction overrides in Typst output. Closed (2026-12-30, verified by the lead).** The Pandoc Typst writer drops `dir` attributes on divs, so the first version of the rules ignored overrides (evidence/rtl-citeproc/edge-1.png). Fixed by rtl-direction2.lua: paragraph and heading direction is now decided in Lua at post-quarto, before citeproc, where citations, inline code and math are still visible. An explicit `dir` on an enclosing div or heading wins; otherwise the first strong character decides, ignoring citations. Each block is wrapped in `#[#set text(dir: …)]`, and a div with an explicit `dir` is wrapped outside its own `#block`, because a wrapper placed inside the block changed bidi order but left alignment on the document direction. Only bibliography entries, which citeproc creates later, still use the Typst show rule. Verified: a Hebrew paragraph in `::: {dir="ltr"}` is left-aligned with its period on the right; English in `::: {dir="rtl"}` is right-aligned with its period on the left; a Hebrew paragraph that opens with a Latin citation is now RTL (the first version wrongly made it LTR); the he/ar citation fixtures render unchanged. Evidence: evidence/rtl-override/. PDF-11.AC1 and PDF-11.AC7 are satisfiable.

- **Quarto passthrough (verified by render):** Quarto passes YAML lang to Typst, but dir: rtl does not change the generated Typst. Typst's default dir: auto infers direction from the language, not from each paragraph. So a fully Hebrew document also lays out English paragraphs and English bibliography entries right-to-left, and moves their final periods. The direction filter must therefore set direction per paragraph and per bibliography entry.
- Apply the filter and font settings through render-time configuration. Keep existing user filters and metadata. Do not rewrite the user's .qmd to enable RTL.
- **Fonts at render time:** make the bundled fonts available to Typst through TYPST_FONT_PATHS, keeping any existing entries, or through Quarto's font-paths option, without rewriting the user's YAML. Keep the user's chosen main font first and append the Hebrew and Arabic fallbacks. The default list is ("Noto Serif", "Noto Serif Hebrew", "Noto Naskh Arabic"). Noto Naskh Arabic must be an explicit fallback, because Typst has no built-in Arabic font.
- **Portability:** a saved document should also render correctly with standalone Quarto, using the saved bibliography and citation metadata. For automatic mixed paragraphs and bare direction attributes, M2b adds an optional **"Make RTL rendering portable"** action. It copies the filter and fonts, with licenses, into a relative project folder, and adds the filter to Typst metadata only after the user agrees. If the user declines, tell them standalone rendering may differ. Never write absolute app-installation paths into the document.
- **Optional LaTeX (deferred, PDF-08):** if it is built later, require XeLaTeX or LuaLaTeX. pdfLaTeX is not supported for RTL. Missing LaTeX must not affect Typst output.

The original source section 5.4 still describes the direction filter as running after Pandoc citeproc and mentions align(start, ...). That wording is listed for reconsideration. Citeproc runs after every Lua filter; the current verified implementation is rtl-direction2.lua, inlined below, which is the verified model for the bundled rtl.lua.

## Lua filters and related configuration

All code below is copied from verification fixtures. These are verified reference implementations, not necessarily the complete production files.

### layout.lua

Provenance: evidence/layout-test/layout.lua.

````lua
-- Map layout classes on divs to raw Typst wrappers (Typst output only)
local map = {
  center = 'center', right = 'right', left = 'left',
  ['align-start'] = 'start', ['align-end'] = 'end'
}
function Div(el)
  if not quarto.doc.is_format('typst') then return nil end
  for _, c in ipairs(el.classes) do
    if map[c] then
      local out = { pandoc.RawBlock('typst', '#align(' .. map[c] .. ')[') }
      for _, b in ipairs(el.content) do out[#out+1] = b end
      out[#out+1] = pandoc.RawBlock('typst', ']')
      return out
    end
    if c == 'justify' then
      local out = { pandoc.RawBlock('typst', '#[#set par(justify: true)') }
      for _, b in ipairs(el.content) do out[#out+1] = b end
      out[#out+1] = pandoc.RawBlock('typst', ']')
      return out
    end
    if c == 'noindent' then
      local out = { pandoc.RawBlock('typst', '#[#set par(first-line-indent: 0em)') }
      for _, b in ipairs(el.content) do out[#out+1] = b end
      out[#out+1] = pandoc.RawBlock('typst', ']')
      return out
    end
  end
  return nil
end
````

### spacing.lua — named styles and line spacing

Provenance: evidence/fmt-17-line-spacing/styles-project/_extensions/editor-layout/spacing.lua.

````lua
-- Project layout filter for the Styles pane test (Typst only).
-- Reads named style definitions from styles.yml next to this filter.
local dir = pandoc.path.directory(PANDOC_SCRIPT_FILE)
local function read_styles()
  local f = io.open(pandoc.path.join({dir, 'styles.yml'}), 'r')
  local styles, cur = {}, nil
  if not f then return styles end
  for line in f:lines() do
    local name = line:match('^([%w%-]+):%s*$')
    if name then cur = name; styles[cur] = {}
    else
      local k, v = line:match('^%s+([%w%-]+):%s*(%S+)%s*$')
      if k and cur then styles[cur][k] = v end
    end
  end
  f:close()
  return styles
end
local styles = read_styles()
function Div(el)
  if not quarto.doc.is_format('typst') then return nil end
  for _, c in ipairs(el.classes) do
    local s = styles[c]
    if s then
      local open, close = '', ''
      if s.linestretch then
        open = '#[#set par(leading: ' .. string.format('%g', tonumber(s.linestretch) * 0.65) .. 'em)\n'
        close = '\n]'
      end
      if s.align then open = open .. '#align(' .. s.align .. ')[\n'; close = '\n]' .. close end
      local out = { pandoc.RawBlock('typst', open) }
      for _, b in ipairs(el.content) do out[#out+1] = b end
      out[#out+1] = pandoc.RawBlock('typst', close)
      return out
    end
  end
  return nil
end
````

### Combined spacing and alignment filter

Provenance: evidence/fmt-17-line-spacing/per-para/spacing.lua.

````lua
-- Layout + line spacing filter (Typst only). Extends layout.lua from the layout tests.
local map = {
  center = 'center', right = 'right', left = 'left',
  ['align-start'] = 'start', ['align-end'] = 'end'
}
-- Typst leading (gap between lines) that reproduces Quarto's linestretch:
-- template sets leading: linestretch * 0.65em
local spacing = {
  ['spacing-single'] = '0.65em',
  ['spacing-onehalf'] = '0.975em',
  ['spacing-double'] = '1.3em',
}
-- Named styles as a Styles pane would define them (normally read from styles.yml).
local named = {
  ['style-single-centered'] = { align = 'center', leading = '0.65em' },
  ['style-double-body'] = { leading = '1.3em' },
  ['style-onehalf-start'] = { align = 'start', leading = '0.975em' },
}
function Div(el)
  if not quarto.doc.is_format('typst') then return nil end
  local align, leading, indent0, justify = nil, nil, false, false
  local hit = false
  for _, c in ipairs(el.classes) do
    if map[c] then align = map[c]; hit = true end
    if spacing[c] then leading = spacing[c]; hit = true end
    if named[c] then
      if named[c].align then align = named[c].align end
      if named[c].leading then leading = named[c].leading end
      hit = true
    end
    if c == 'noindent' then indent0 = true; hit = true end
    if c == 'justify' then justify = true; hit = true end
  end
  if not hit then return nil end
  local sets = {}
  if leading then sets[#sets+1] = 'leading: ' .. leading end
  if indent0 then sets[#sets+1] = 'first-line-indent: 0em' end
  if justify then sets[#sets+1] = 'justify: true' end
  local open, close = '', ''
  if #sets > 0 then open = '#[#set par(' .. table.concat(sets, ', ') .. ')\n'; close = '\n]' end
  if align then open = open .. '#align(' .. align .. ')[\n'; close = '\n]' .. close end
  local out = { pandoc.RawBlock('typst', open) }
  for _, b in ipairs(el.content) do out[#out+1] = b end
  out[#out+1] = pandoc.RawBlock('typst', close)
  return out
end
````

### landscape.lua

Provenance: evidence/fmt-28-landscape/mid/landscape.lua.

````lua
-- Landscape sections: ::: {.landscape} ... ::: (Typst only).
-- #set page(flipped:) starts a new page when the orientation changes.
local function has(el, cls)
  for _, c in ipairs(el.classes) do if c == cls then return true end end
  return false
end
function Div(el)
  if not quarto.doc.is_format('typst') then return nil end
  if has(el, 'landscape') then
    local out = { pandoc.RawBlock('typst', '#set page(flipped: true)') }
    for _, b in ipairs(el.content) do out[#out+1] = b end
    out[#out+1] = pandoc.RawBlock('typst', '#set page(flipped: false)')
    return out
  end
  return nil
end
````

### Hanging indent

**hang2.lua** — provenance: evidence/citeproc-hanging-indent/hang2.lua. Verified test filter; the production filter parameterizes the hanging-indent value.

````lua
-- Typst only: ensure a #refs div exists and starts with a hanging-indent rule.
-- Citeproc runs after Lua filters and fills an existing #refs div in place.
local RULE = '#set par(hanging-indent: 1.5em, first-line-indent: 0em)'
function Pandoc(doc)
  if not quarto.doc.is_format('typst') then return nil end
  local found = false
  doc.blocks = doc.blocks:walk({ Div = function(el)
    if el.identifier == 'refs' then
      found = true
      el.content:insert(1, pandoc.RawBlock('typst', RULE))
      return el
    end
  end })
  local has_cite = false
  doc.blocks:walk({ Cite = function() has_cite = true end })
  if not found and has_cite then
    doc.blocks:insert(pandoc.Div({ pandoc.RawBlock('typst', RULE) }, pandoc.Attr('refs')))
  end
  return doc
end
````

### Direction

**rtl-direction2.lua** — provenance: evidence/rtl-override/rtl-direction2.lua. Register it at: post-quarto for Typst. It reads rtl-entries.typ from the same directory, so both files are required.

````lua
-- rtl-direction2.lua (Typst only). Registered at post-quarto (still before citeproc).
-- 1) Paragraph/heading direction is decided HERE, where Cite/Code/Math are still
--    visible: explicit dir on an enclosing div or the block wins; otherwise the first
--    strong character of the block, ignoring citations, inline code and math.
-- 2) Bibliography entries (created later by citeproc) get direction from the Typst
--    show rule in rtl-entries.typ, injected at the top of the document.
local here = pandoc.path.directory(PANDOC_SCRIPT_FILE)
local function strong(s)
  for _, c in utf8.codes(s) do
    if (c >= 0x0590 and c <= 0x08FF) or (c >= 0xFB1D and c <= 0xFDFF) or (c >= 0xFE70 and c <= 0xFEFF) then return 'rtl' end
    if (c >= 0x41 and c <= 0x5A) or (c >= 0x61 and c <= 0x7A) or (c >= 0xC0 and c <= 0x24F) then return 'ltr' end
  end
end
local function inl_dir(inlines)
  local d
  pandoc.Inlines(inlines):walk({
    Cite = function(_) return {} end, Code = function(_) return {} end, Math = function(_) return {} end,
  }):walk({ Str = function(s) if not d then d = strong(s.text) end end })
  return d
end
local function wrap(b, d)
  return { pandoc.RawBlock('typst', '#[#set text(dir: ' .. d .. ')'), b, pandoc.RawBlock('typst', ']') }
end
local function process(blocks, explicit)
  local out = pandoc.Blocks({})
  for _, b in ipairs(blocks) do
    if b.t == 'Div' then
      local d = b.attributes.dir
      if d == 'rtl' or d == 'ltr' then b.attributes.dir = nil else d = explicit end
      b.content = process(b.content, d)
      if d and d ~= explicit then out:extend(wrap(b, d)) else out:insert(b) end
    elseif b.t == 'Para' or b.t == 'Plain' or b.t == 'Header' then
      local d = (b.t == 'Header' and (b.attributes.dir == 'rtl' or b.attributes.dir == 'ltr') and b.attributes.dir) or explicit or inl_dir(b.content)
      if d then out:extend(wrap(b, d)) else out:insert(b) end
    elseif b.t == 'BlockQuote' or b.t == 'BulletList' or b.t == 'OrderedList' then
      if b.t == 'BlockQuote' then b.content = process(b.content, explicit)
      else for i, item in ipairs(b.content) do b.content[i] = process(item, explicit) end end
      out:insert(b)
    else out:insert(b) end
  end
  return out
end
function Pandoc(doc)
  if not quarto.doc.is_format('typst') then return nil end
  local f = io.open(pandoc.path.join({here, 'rtl-entries.typ'}), 'r'); local code = f:read('a'); f:close()
  doc.blocks = process(doc.blocks, nil)
  doc.blocks:insert(1, pandoc.RawBlock('typst', code))
  return doc
end
````

**rtl-entries.typ** — provenance: evidence/rtl-override/rtl-entries.typ.

````typst
// Per-paragraph and per-bibliography-entry direction from the first strong character.
// Paragraphs: show rule on par. Bibliography entries: show rule on the labelled
// blocks <ref-...> that Pandoc citeproc writes for each entry.
#let plain(c) = {
  if c == none { return "" }
  let f = c.func()
  if f == text { return c.text }
  if f == linebreak { return " " }
  if c.has("children") { return c.children.map(plain).join() }
  if c.has("child") { return plain(c.child) }
  if c.has("body") { return plain(c.body) }
  if c.has("text") { return c.text }
  return ""
}
#let strong-dir(s) = {
  for c in s.clusters() {
    if c.match(regex("\\p{L}")) != none {
      if c.match(regex("[\\p{Hebrew}\\p{Arabic}]")) != none { return rtl }
      return ltr
    }
  }
  return none
}
#show block: it => {
  if it.has("label") and it.label != none and str(it.label).starts-with("ref-") {
    let d = strong-dir(plain(it.body))
    if d == none { return it }
    return block(width: 100%, align(if d == rtl { right } else { left }, text(dir: d, it.body)))
  }
  it
}
````

### Test extension configuration

Provenance: evidence/fmt-17-line-spacing/styles-project/. The version 0.1.0 belongs only to this test extension.

_extensions/editor-layout/_extension.yml:

````yaml
title: Editor layout
author: spec verification
version: 0.1.0
contributes:
  filters:
    - spacing.lua
````

_quarto.yml:

````yaml
project:
  type: default
filters:
  - editor-layout
````

_extensions/editor-layout/styles.yml:

````yaml
# Named paragraph styles (Styles pane definitions)
style-single-centered:
  align: center
  linestretch: 1
style-double-body:
  linestretch: 2
style-onehalf-start:
  align: start
  linestretch: 1.5
````

### Verified layout implementation notes

**Implementation note (verified 2026-12-30):** The direction filter cannot run after Pandoc citeproc, because citeproc runs after every Lua filter, including post-quarto. Implement it as a Lua filter registered at: post-quarto that injects Typst show rules, the same way hang2.lua injects its rule. Decide paragraph and heading direction in Lua (rtl-direction2.lua), honoring explicit `dir` on divs and headings and skipping citations, code and math when finding the first strong character, and wrap each in `#[#set text(dir: …)]`, with explicit-dir divs wrapped outside their `#block`. Use a `#show block` rule only for citeproc entries, which are blocks labelled `<ref-ID>`. Decide direction from the first strong character. Put each entry in a full-width block aligned right for RTL and left for LTR, not with align(start). The Typst writer drops `dir` attributes, which is why the Lua stage must read them (section 10, item 14). Evidence: evidence/rtl-citeproc/.

**Implementation note (verified 2026-12-30):** FMT-17: document spacing is YAML linestretch. Typst leading is linestretch × 0.65em, so 0.65em, 0.975em, and 1.3em for 1, 1.5, and 2. Per-paragraph and named-style spacing is a div class plus a project Lua filter emitting `#[#set par(leading: …)]`, which can share one wrapper with the alignment classes. FMT-28: whole-document landscape is `#set page(flipped: true)` in include-in-header or include-before-body. Do not use papersize, because "landscape" and "a4-landscape" fail. Mid-document landscape is `::: {.landscape}` plus a filter emitting `#set page(flipped: true)` and then `#set page(flipped: false)`, in the same format. No separate format file is needed, and never use `#pagebreak(flipped: ...)`. Evidence: evidence/fmt-17-line-spacing/, evidence/fmt-28-landscape/.

**Implementation note (verified 2026-12-30):** The bibliography direction rules and the hanging-indent rule use the same post-quarto injection point. In the test, hang2.lua and rtl-direction.lua ran together, the hanging-indent rule stayed inside #refs, and the English entry was LTR. Only a one-line entry was tested, so check hanging indents on wrapped RTL and LTR entries together in M8. Evidence: evidence/rtl-citeproc/edge.typ.

### FMT-14 — Project layout extension and Typst filter

Ship paragraph and page layout as a project-local Quarto extension whose Lua filter translates standard div classes and attributes for Typst.

- Priority: P0; effort: L; milestone: M5L
- Dependencies: CORE-01, CORE-10, CORE-06, PDF-02, PDF-11, FMT-07
- Diff risk: MED — The first layout edit adds a filters entry and installs project extension files; existing filters must be preserved.

- FMT-14.AC1: The first use of a layout feature copies _extensions/editor-layout/ into the project, including _extension.yml, layout.lua, and the project-level style definitions in styles.yml, and adds editor-layout to filters in _quarto.yml for a project or in the document front matter for a standalone file. Existing filters remain in their original relative order.
- FMT-14.AC2: Rendering fixtures with divs .align-center, .align-start, .align-end, .justify, .noindent, and .blockquote-single produces the corresponding Typst wrappers and formatted PDF. The filter extends the behavior tested in evidence/layout-test/layout.lua; a regression fixture confirms that unfiltered Quarto Typst output drops div classes and style and custom-style attributes.
- FMT-14.AC3: The filter reads project-level style definitions from _extensions/editor-layout/styles.yml. Nested divs preserve their boundaries, direct-formatting attributes override named-style values without affecting following paragraphs, existing direction divs continue to work, and unknown classes are preserved.
- FMT-14.AC4: No layout feature inserts raw Typst into the document body. HTML export of the same document succeeds and retains all document text.
- FMT-14.AC5: Installing the extension again neither duplicates the filters entry nor overwrites user-modified style definitions; an incompatible existing extension produces an inline warning.
- FMT-14.AC6: RTL: In Hebrew and Arabic documents, direction-dependent layout controls mirror; .align-start places text at the right edge and .align-end at the left edge, while an embedded English paragraph uses the opposite edges. The filter passes inside and outside margins through according to the binding side.
- FMT-14.AC7: Round trip: Open and save an unmodified fixture containing this feature, including existing layout wrappers and YAML comments; the saved file is byte-identical. Then apply the Centered style to one paragraph in a standalone document that does not yet use the extension, adding only that paragraph's wrapper and the layout filter entry to YAML; only the touched lines change, plus the minimal blank separators required for a newly inserted block, and list spacing, escapes, footnotes, and unrelated layout settings remain unchanged.
- FMT-14.AC8: Standalone render: After saving, close the app and run plain quarto render paper.qmd in the project; the resulting PDF is visually identical to the app's Typst PDF for the same fixture, with the same page count, text positions, and fonts.
- FMT-14.AC9: RStudio baseline — reconstructed from docs/source, not measured: RStudio takes 4 steps: (1) create a Lua filter, (2) write the mapping from div classes to Typst, (3) add the filter to filters in YAML, and (4) wrap the paragraph in a styled div. In this editor, applying the first style takes 2 actions and installs the extension automatically. The editor completes the same task in the editing surface or an inline panel, without a modal dialog.
