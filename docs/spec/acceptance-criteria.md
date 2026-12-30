Status: APPROVED by Noam Sellam, 2026-12-30. Coding agents may proceed, halting for review after M2b and at every milestone after that.

Amended 2026-12-30, approved by Noam Sellam: Quarto 2 is the target runtime. See Amendment 1 in runtime-pin.md.

Sibling files: milestones.md (all 13 milestones, their items, entry and exit criteria, tests and review stops); locked-decisions.md (locked decisions and hard constraints); backlog-summary.md (all 80 active backlog items, the CIT-04 merge, deferred items and retired criteria); citation-model.md (citations, library, citeproc, hanging indents and direction); bundle-format.md (.qmd output, round-trip rules, project layout and filters); ime-criteria.md (CORE-10 and IME composition); runtime-pin.md (runtime versions and environment).

# Acceptance criteria

Repackaged from the Quarto Visual Editor executable specification, version 1.0, 2026-12-30 (plan revision 5.1, backlog v1), using the bundle state updated at 12:25 on 2026-12-30. No decision, criterion or backlog content was changed. References such as "section 5.4" inside quoted text refer to sections of that source specification; their content is reproduced in this set of files. Evidence paths are provenance only; nothing in the original archive is needed.

This is the complete acceptance-criteria appendix, reproduced in full. It is authoritative for criterion wording, after the locked decisions. The following locked decisions supersede earlier backlog wording about citation processors, per-document bibliographies or first-run execution prompts.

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

## Complete appendix

Generated from backlog/backlog-v1.json by generate-appendix.mjs (Node). Do not edit by hand; regenerate instead.

Counts from the JSON: 80 active items (54 P0, 21 P1, 5 P2); 676 active criteria; 18 retired criteria. CIT-04 is merged into CIT-02 and has no criteria of its own.

Items are grouped by the milestone in which they are **completed**, in plan order. Partial work in earlier milestones is noted on the item. Full criterion text is reproduced exactly as stored in the JSON.

### M0 (1 item completed)

#### PDF-01 — Detect and configure system Quarto in Distrobox

- Priority: P0
- Dependencies: None
- Diff risk: LOW
- Description: Detect and validate the system Quarto installation inside Distrobox; v1 uses that installation and bundles no Quarto runtime.

- PDF-01.AC5: RTL: The environment check reports whether the bundled Hebrew and Arabic fonts are present and readable. Removing one bundled font in a test installation displays a named warning for that font without preventing English-only editing.
- PDF-01.AC6: Quarto 2 supplies neither Pandoc nor Typst. The app checks both with --version, looking where Quarto 2 looks: QUARTO_PANDOC and QUARTO_TYPST first, then PATH. Pandoc 3.13 or later and Typst 0.15.1 or later are required; a missing, broken, or older one produces a clear message and disables rendering. No LaTeX installation is required for Typst.
- PDF-01.AC7: A configured path that is missing, non-executable, or not a valid Quarto executable produces a clear error identifying that path and offering to correct or clear it, without crashing or silently switching to another executable. A version command that hangs is terminated after 5 seconds.
- PDF-01.AC8: All renders and citation preprocessing use the same selected system Quarto executable and the Pandoc it finds; changing the configured path takes effect on the next render without restarting the app.
- PDF-01.AC9: When no custom path is configured, the app running inside Distrobox searches the container's PATH for an executable named q2 and uses the first match. The app package does not bundle or install a separate Quarto distribution.
- PDF-01.AC10: The user can configure an absolute path to a Quarto executable in settings; the configured path takes precedence over PATH and persists across restarts in app-side settings. Clearing it restores PATH detection.
- PDF-01.AC11: The app runs the selected executable with --version and displays the detected version. Quarto 2.0.56-nightly.20261229 or later is supported; an older or unparseable version produces a clear message showing the detected version and the required minimum, and disables rendering until a supported version is selected.
- PDF-01.AC12: If Quarto is not found, starting the app or clicking PDF or live preview shows a clear Quarto not found error telling the user to install Quarto inside the Distrobox container and add it to PATH, or to set its path in settings. The app does not crash, and editing and saving remain available.

### M1 (0 items completed)

No item is completed in M1; it contains partial work only.

### M2a (2 items completed)

#### CORE-10 — Shared RTL and mixed-direction editing foundation

- Priority: P0
- Dependencies: CORE-02
- Diff risk: MED
- Partial work earlier in: M1
- Description: Provide shared Hebrew and Arabic direction detection, manual direction overrides, bidirectional cursor behavior, and popup positioning.

- CORE-10.AC1: RTL: In a document without an explicit direction, each paragraph, heading, list item, and table cell takes its direction from its first strong character, ignoring citations, inline code, and math: 2024 — שלום is RTL, 2024 — مرحبا is RTL, and 2024 — Smith שלום is LTR. Deleting the initial text recalculates the direction; a block with no strong character inherits its container or document direction, defaulting to LTR. Detection writes nothing to the file.
- CORE-10.AC2: RTL: Controls labeled Auto, Right-to-left, and Left-to-right set the direction of selected blocks; Ctrl+Shift+D sets RTL and Ctrl+Shift+A sets LTR (Cmd on macOS). Setting RTL on one paragraph wraps only that paragraph in ::: {dir="rtl"} and :::, adding only necessary blank separators; changing the same override edits the existing attribute, and restoring Auto removes only the wrapper or attribute created for that override.
- CORE-10.AC3: RTL: The editor reads and preserves existing directional divs, spans such as [text]{dir="rtl" lang="ar"}, heading attributes, and YAML lang and dir values, including inherited project metadata. An explicit local override takes precedence over automatic detection. Saving adds no Unicode bidi controls and preserves any existing ones; selecting a phrase and setting its direction creates one bracketed span.
- CORE-10.AC4: RTL: In כפי שנאמר [@smith2020] ועוד and قال Smith ذلك, citations and inline code are isolated directional units. Left and Right move to the visually adjacent grapheme boundary; Shift+Left and Shift+Right extend the selection visually, and dragging across the same positions selects the same logical text. A citation is crossed as a unit, and Backspace removes a Hebrew or Arabic letter together with its combining marks.
- CORE-10.AC5: RTL: All citation pickers, slash menus, and dropdowns use a shared anchor: in an RTL block the popup's right edge aligns with the caret, and in an LTR block its left edge aligns with the caret. At either viewport edge the popup shifts to remain fully visible; each result's author and title use dir="auto" and isolation.
- CORE-10.AC6: RTL: Committing text through IME composition does not trigger input rules or autocomplete before composition ends; code cells, raw Typst, and math remain left-to-right.
- CORE-10.AC7: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, set one paragraph's manual direction to RTL. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- CORE-10.AC8: RTL: The same first-strong-character rule supplies directions for PDF paragraphs and bibliography entries in PDF-11: an English paragraph in a Hebrew or Arabic document is LTR, and its final period remains on the right; Hebrew and Arabic paragraphs within an English document are RTL.
- CORE-10.AC9: IME direction stability: block direction is never recomputed while composition is active (between compositionstart and compositionend). Typing the first composed character into an empty Auto block leaves its direction unchanged until the character is committed; after commit, the first-strong-character rule runs once with no visible flicker (no intermediate direction frame in a recorded test).
- CORE-10.AC10: IME no node splitting: a composed Hebrew letter with niqqud, an Arabic letter with harakat, and a lam-alef sequence each end up as contiguous text in a single text node within their paragraph. No grapheme cluster is split across text nodes or marks, no extra empty nodes or marks are created, and the serialized .qmd contains exactly the committed characters, with nothing duplicated or dropped.
- CORE-10.AC11: IME marks and atoms: composing inside a bold or italic run keeps the mark unbroken, composing directly next to a citation atom never breaks or enters the atom, and the caret ends immediately after the committed text.
- CORE-10.AC12: IME triggers and cancel: typing `@`, `[@`, or `/` during composition opens no picker or menu, and they work normally after commit. Cancelling composition with Escape or by blurring leaves no partial characters in the document or in the undo history.
- CORE-10.AC13: IME undo: a single undo after a committed word removes the whole committed text, never half a grapheme, and redo restores it exactly.
- CORE-10.AC14: IME round trip: a file edited only through composition sessions changes only the touched lines, and composing then deleting back to the original text yields a byte-identical save.
- CORE-10.AC15: IME real input stack: tests cover direct keyboard input (most Hebrew and Arabic Linux layouts don't compose) and true composition via dead keys for niqqud and harakat through IBus and Fcitx5, plus a CJK IME as a composition-event stress case. They run on real WebKitGTK through tauri-driver, in addition to synthetic composition-event tests in Vitest/Playwright.

#### CIT-01 — Inline parenthetical citation autocomplete

- Priority: P0
- Dependencies: CORE-02, CORE-05, LIB-05, LIB-08, CORE-10
- Diff risk: LOW
- Description: Open a non-modal library search when the user types [@ and insert the selected source as a parenthetical citation.

- CIT-01.AC1: Typing [@ followed by smi shows a dropdown containing library entries whose author or title matches 'smi' within 150 ms on a 10,000-entry library; the same parenthetical picker opens when the user presses Shift+Cmd/Ctrl+F8. Selecting the Smith fixture and pressing Enter again completes [@smith2020].
- CIT-01.AC2: The dropdown displays author, year, and title, never the citekey; it appears next to the caret without a modal backdrop, and document focus remains on the current line. Enter or Tab selects the highlighted entry and leaves the citation active on that line for optional details; the user is never asked to choose or edit a citation ID.
- CIT-01.AC3: Search also matches publication year and ignores case and diacritics: francois finds François, and 2020 finds entries published in 2020.
- CIT-01.AC4: Up and Down move through results; Escape closes the dropdown and leaves the literal typed characters; a single undo after selecting and completing a citation restores the text before the trigger.
- CIT-01.AC5: The autocomplete does not open inside inline code, fenced code cells, math, or YAML front matter, and typing a backslash followed by @ inserts a literal character without opening it.
- CIT-01.AC6: Typing ] after selecting a source completes the citation and places the caret after the closing bracket; if no results match, the dropdown shows an inline empty state.
- CIT-01.AC7: RTL: In Hebrew and Arabic paragraphs, typing [@ or pressing the citation shortcut opens the picker with its right edge at the visual caret. Searching כהן, כֹּהֵן, محمد, or محمـد returns the corresponding unpointed or pointed records; results isolate Hebrew, Arabic, and Latin names, keep focus on the document line, and remain inside the viewport near its left edge.
- CIT-01.AC8: RStudio comparison: Pressing Shift+Cmd/Ctrl+F8 opens citation search in 1 chord with 0 modal dialogs and 0 citation-ID prompts; the same chord in RStudio opens 1 modal Insert Citation dialog. The complete insertion of (Said 1978, 45) from this trigger takes at most 9 keystrokes, compared with about 15 in RStudio.
- CIT-01.AC9: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, perform the feature's main citation action. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

### M2b (3 items completed)

#### CIT-03 — In-flow locators, prefixes, and suffixes

- Priority: P0
- Dependencies: CIT-01, CORE-10, CORE-01
- Diff risk: LOW
- Description: Allow page numbers and other citation details to be typed without leaving the citation.

- CIT-03.AC1: Immediately after selecting a source, the user continues typing in the same inline input on the document line; with Smith selected, typing , p. 12] saves [@smith2020, p. 12].
- CIT-03.AC2: After selecting the Said 1978 fixture, typing the bare number 45 and pressing Enter saves [@said1978, p. 45]. Typing p.45, pp. 33-35, chap. 2, chapter 4, l. 10, or sec. 4 saves the entered locator text without losing its label.
- CIT-03.AC3: Typing [see @, selecting Smith, and then typing , p. 12, emphasis added] saves [see @smith2020, p. 12, emphasis added]; pressing Alt+Enter while composing toggles an inline prefix input on the same document line, and entering see there produces the same prefix without moving focus out of the document.
- CIT-03.AC4: Inserting (Said 1978, 45) with Shift+Cmd/Ctrl+F8, said, Enter, 45, Enter takes exactly 9 keystrokes; the formatted citation updates while the locator is entered, and document focus never leaves the current line.
- CIT-03.AC5: Completing a citation returns directly to writing; Escape during detail entry closes suggestions while retaining the entered text.
- CIT-03.AC6: RTL: In a Hebrew paragraph, entering ע׳ 45, and in an Arabic paragraph entering ص ٤٥, saves each locator exactly as entered and previews it after the source in RTL reading order. Typing the Hebrew prefix ראו or Arabic prefix انظر preserves logical input order; Left/Right and Shift selection within the active locator follow CORE-10.
- CIT-03.AC7: RStudio comparison: Inserting (Said 1978, 45) takes 9 keystrokes or fewer, compared with about 15 in RStudio through either inline completion or its dialog, and matches or improves on Word with Zotero's about 9 keystrokes. The test requires 0 modal dialogs, focus remaining on the document line, the locator typed in flow, and (Said 1978, 45) displayed while editing.
- CIT-03.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, perform the feature's main citation action. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- CIT-03.AC9: With citeproc: true, a citation containing the prefix see, locator p. 45, and suffix emphasis added renders in both the editor and Typst PDF using Pandoc citeproc, and the saved citation remains standard Pandoc Markdown.

#### PDF-11 — RTL Typst PDF output and fonts

- Priority: P0
- Dependencies: CORE-10, PDF-01, CORE-01
- Diff risk: LOW
- Description: Render Hebrew and Arabic documents to Typst PDF with consistent direction, fonts, shaping, and bilingual citations.

- PDF-11.AC1: RTL: Rendering a fixture containing Hebrew, Arabic, and English paragraphs produces right-aligned RTL paragraphs and left-aligned LTR paragraphs matching the editor; explicit dir overrides are honored even when the surrounding document has the opposite direction.
- PDF-11.AC2: RTL: On a system without Hebrew or Arabic fonts installed, bundled Noto Serif Hebrew, Noto Naskh Arabic, and Noto Serif produce a PDF with no missing-glyph warnings; extracted text preserves the logical Hebrew and Arabic characters, including niqqud and Arabic diacritics.
- PDF-11.AC3: RTL: A visual regression test of العربية and لا confirms connected Arabic letterforms and the lam-alef ligature; code blocks within the same document remain LTR.
- PDF-11.AC4: RTL: In Hebrew and Arabic paragraphs, citations (Said 1978, 45), a Hebrew author citation, and a mixed group retain correct parenthesis and punctuation order. A mixed bibliography renders each entry in the direction of its first strong character, with its year and page range ordered correctly.
- PDF-11.AC5: RTL: Rendering applies these settings after preserving the user's existing filters and does not change the .qmd file. An optional Make RTL rendering portable action copies the filter, fonts, and licenses into the project and adds relative Typst metadata only after confirmation; declining leaves the file unchanged.
- PDF-11.AC6: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, render the RTL fixture, then separately confirm portable RTL setup. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- PDF-11.AC7: RTL: Quarto's YAML dir: rtl does not by itself set the direction in the generated Typst document. The renderer therefore determines direction separately for every paragraph and every bibliography entry from its first strong character and emits explicit Typst direction; an explicit per-block override remains respected. With lang: he and dir: rtl, an English paragraph beginning Edward Said discusses המזרח. is rendered LTR with its final period at the right end of the sentence.
- PDF-11.AC8: RTL regression: Render a Hebrew document containing an English APA bibliography entry beginning Said, Edward W. and ending in a period, together with Hebrew and Arabic bibliography entries. In the PDF image, the English entry is LTR and its trailing period appears immediately to the right of its final text, not to the left of Said; the Hebrew and Arabic entries remain RTL.
- PDF-11.AC9: RTL: Typst has no built-in Arabic font. The app bundles Noto Naskh Arabic and configures it as the Arabic font or fallback, so Arabic text uses that font even when the system has no Arabic font or would otherwise choose an unsuitable fallback. The font is licensed under SIL Open Font License 1.1, which permits bundling and redistribution with software; each distributed copy includes the copyright notice and OFL text, and the font is not sold by itself.
- PDF-11.AC10: After the user enables Make RTL rendering portable for a Hebrew or Arabic document, closing the app and running plain quarto render produces the same paragraph and bibliography directions and uses the project-local copies of the RTL filter and Noto fonts. The project copy contains only relative paths and preserves existing user filters.
- PDF-11.AC11: RTL regression: Rendering a Hebrew or Arabic document containing [@nosuchkey] and a valid citation produces a PDF through Pandoc citeproc, retains the valid citation, and displays an isolated missing-citation marker without moving the surrounding punctuation.

#### CORE-11 — Ask before running code in unfamiliar files

- Priority: P0
- Dependencies: PDF-10, PDF-12, CORE-10
- Diff risk: LOW
- Description: Pause code execution when opening a document not authored in this app and remember the user's choice for that file during the current session.

- CORE-11.AC1: A file created in the app runs its chunks immediately with no prompt, including after restarting the app. The app identifies authored files through a persistent registry in its application data directory, keyed by canonical path and storing the SHA-256 content hash of the last saved content; nothing identifying authorship is written to the .qmd. The registry is updated after each in-app save, and moving or renaming a file within the app or using Save As updates or adds the corresponding registry entry. Moving a file outside the app makes the new path unfamiliar and triggers the prompt. Editing an authored file outside the app changes its hash and also triggers the prompt; a different file placed at a previously registered path is likewise prompted.
- CORE-11.AC2: An outside .qmd opens with chunk execution paused. The preview shows the document's text and a clear inline banner, not a blocking dialog, with the buttons Run code and Don't run.
- CORE-11.AC3: The choice holds for that file until the app quits: closing and reopening the same file in the same session does not ask again. After restarting the app, opening that outside file asks again.
- CORE-11.AC4: Choosing Don't run leaves the per-document execution toggle off for that file for the remainder of the session. Turning the toggle on later counts as consent and runs the chunks without another prompt.
- CORE-11.AC5: The trust prompt never writes to the .qmd file. Opening the file, choosing either option, and saving with no edits leaves it byte-identical; trust state lives only in app or session memory and never in front matter. Diff risk remains LOW.
- CORE-11.AC6: RTL: The banner text and buttons render and mirror correctly in a Hebrew or Arabic UI and in an RTL document, and Hebrew and Arabic filenames such as פרק.qmd and فصل.qmd display correctly in the banner.
- CORE-11.AC7: No chunk runs before the user consents. In a test fixture whose R chunk writes a marker file, opening the live preview, refreshing it, clicking PDF, rendering a project that includes the file, or otherwise starting a render while the prompt is pending creates no marker file; the marker also remains absent after Don't run. After Run code, the marker file is created.

### M3 (6 items completed)

#### CORE-01 — Lossless, minimal-diff .qmd serializer

- Priority: P0
- Dependencies: None
- Diff risk: HIGH
- Partial work earlier in: M1
- Description: Preserve the original source of every unchanged part of a .qmd file and rewrite only the ranges the user edits.

- CORE-01.AC1: A corpus of at least 30 .qmd files includes CRLF and LF files, a UTF-8 BOM, a file without a final newline, tabs, trailing spaces, hard line breaks, YAML comments, mixed list markers, both emphasis styles, tables, and Quarto-specific constructs; for every file, opening and saving without edits yields a byte-identical file.
- CORE-01.AC2: Editing one paragraph changes only that paragraph's affected lines: replacing one word in a hard-wrapped paragraph changes only the line containing that word and preserves all other line breaks.
- CORE-01.AC3: A fixture using _italic_, __bold__, * and + bullets, ordered lists starting at 3., pipe tables with uneven spacing, {.note #id key="v"} attributes, and YAML comments retains each of those forms when an unrelated paragraph is edited.
- CORE-01.AC4: Scripted sequences of edits, undo, and redo produce the same saved bytes as the corresponding restored document state; undoing all edits to the originally opened state restores the original bytes.
- CORE-01.AC5: Parsing a corpus file into the editor model and serializing that model without edits yields the original bytes, even after ten repeated parse-and-serialize cycles.
- CORE-01.AC6: A fixture containing - one and * two with a single space after each marker, literal characters such as snake_case and # inside C#, an inline footnote ^[note], a fenced code block without attributes, and the reference link [site][ref] saves byte-identically without edits; editing an unrelated paragraph preserves all of these constructs.
- CORE-01.AC7: RTL: The round-trip corpus includes Hebrew text with niqqud, Arabic text with diacritics, existing U+200F and U+2067 characters, lang: he, dir: rtl, directional divs, and spans. Opening and saving preserves every byte; changing one word in such a paragraph changes only that line and adds no directional markup.
- CORE-01.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, open and save the fixture, then edit one word in its first paragraph. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### CORE-05 — Unified undo and redo

- Priority: P0
- Dependencies: CORE-01
- Diff risk: LOW
- Partial work earlier in: M1, M2a
- Description: Provide document undo and redo with sensible grouping for editor actions.

- CORE-05.AC1: Cmd/Ctrl+Z undoes and Cmd/Ctrl+Shift+Z redoes; Ctrl+Y also redoes on Windows and Linux.
- CORE-05.AC2: Inserting a multi-item citation, pasting a formatted excerpt, or inserting a callout is undone by a single undo, restoring the exact previous bytes.
- CORE-05.AC3: A restored citation or emphasis originally written as _text_ returns as _text_, even if the default serialization uses *text*.
- CORE-05.AC4: Undoing back to the last saved state clears the unsaved-changes indicator.
- CORE-05.AC5: Performing a new edit after undo clears the redo stack.
- CORE-05.AC6: RTL: Typing مرحبًا, applying a manual RTL override, and inserting a Latin citation are separate undo steps where the actions are separate transactions; undoing each step restores the exact bytes and logical caret position, and redoing restores the edited bytes.
- CORE-05.AC7: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, edit one word, undo the edit, and redo it. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### CORE-02 — Quarto-aware parsing and opaque preservation

- Priority: P0
- Dependencies: CORE-01
- Diff risk: HIGH
- Partial work earlier in: M1
- Description: Parse Pandoc Markdown and Quarto constructs into the editor model while keeping unsupported constructs as intact raw nodes.

- CORE-02.AC1: A fixture containing callouts, nested ::: divs, {r} and {python} code cells, @fig-x, {{< meta title >}}, footnotes, inline and display math, and raw ```{=typst} blocks is recognized with each construct's source range matching the fixture.
- CORE-02.AC2: An unsupported construct, such as a custom fenced div or an unrecognized shortcode, appears as an editable raw node with a distinct visual marker and saves back to its exact original text.
- CORE-02.AC3: Inside code cells, inline code, and math, the text @smith2020, **x**, and ::: remains literal and is not parsed as a citation, bold text, or a div.
- CORE-02.AC4: Typing literal characters such as _, *, [, and # into a new paragraph saves text that Quarto renders as those same literal characters, using escaping only where required; unrelated existing text gains no escapes.
- CORE-02.AC5: An unclosed fenced div or malformed front matter opens with a warning and does not lose any source bytes on save.
- CORE-02.AC6: Reference links such as [site][ref] and their definition [ref]: https://example.com remain reference links and are not converted to inline links; inline footnotes ^[note] remain inline footnotes.
- CORE-02.AC7: RTL: The parser recognizes ::: {dir='rtl'}, [English]{dir=ltr}, ## כותרת {dir="rtl"}, and document dir metadata, preserving equivalent quoting styles. In שָׁלוֹם [@smith2020] مرحبًا, every parsed citation and text range maps back to the exact original substring.
- CORE-02.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, parse the fixture and edit one word in its first paragraph. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### CORE-03 — Create, open, and save local documents

- Priority: P0
- Dependencies: CORE-01, CORE-02, CORE-10
- Diff risk: LOW
- Partial work earlier in: M1
- Description: Create, open, save, and save-as .qmd documents through the Tauri desktop app.

- CORE-03.AC1: Creating a new document writes a minimal UTF-8 header with format.typst.citeproc: true, expressed as format: followed by nested typst: and citeproc: true keys; the cursor starts in the body.
- CORE-03.AC2: Cmd/Ctrl+O opens a chosen existing .qmd file, and opening the same file from a second window or via the operating system loads its exact contents.
- CORE-03.AC3: Cmd/Ctrl+S saves through an atomic write: a simulated failure during the write leaves the previous file intact.
- CORE-03.AC4: Save As to a different folder writes a new file; if relative image or bibliography paths would break, the user is offered a choice between keeping the original text and rewriting the affected references, and only those references change.
- CORE-03.AC5: Closing a document with unsaved changes prompts to save, discard, or cancel; cancel leaves the document open with its edits.
- CORE-03.AC6: RTL: Creating, opening, saving, and saving as פרק א.qmd and فصل١.qmd preserves Unicode filenames and content. The document settings offer Hebrew and Arabic as document languages; choosing Hebrew on a document without language metadata adds only lang: he, while declining leaves the document unchanged.
- CORE-03.AC7: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, save the fixture and then edit one word in its first paragraph. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### CORE-04 — Visual and source editing modes

- Priority: P0
- Dependencies: CORE-01, CORE-02, CORE-05, CORE-10
- Diff risk: MED
- Description: Let the user switch between the visual editor and a raw .qmd source editor.

- CORE-04.AC1: Cmd/Ctrl+Shift+F4 toggles visual and source mode (and Cmd/Ctrl+Alt+/ is an alternative), and the source mode displays the exact text that would currently be saved, including generated citekeys, with a note that this is the raw file.
- CORE-04.AC2: The cursor stays in the corresponding paragraph when switching; for a cursor in the third paragraph, switching to source and back returns to the third paragraph.
- CORE-04.AC3: Editing a single line in source mode and switching back changes only that line in the saved file.
- CORE-04.AC4: Syntax highlighting in source mode distinguishes YAML front matter, code cells, citations, cross-references, divs, and shortcodes.
- CORE-04.AC5: Undo history remains available across mode switches, and one undo reverses the latest edit made in either mode.
- CORE-04.AC6: RTL: Source mode displays Hebrew and Arabic paragraphs according to their detected or explicit direction without changing bytes. Placing the caret after שָׁלוֹם in a mixed line and switching visual → source → visual maps back to the same logical character offset, within the precision of an atomic citation boundary.
- CORE-04.AC7: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, switch to source mode and back, then edit one word in its first paragraph. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### CORE-06 — Minimal front-matter metadata editing

- Priority: P0
- Dependencies: CORE-01, CORE-02, CORE-10
- Diff risk: HIGH
- Partial work earlier in: M2a
- Description: Edit common document settings while preserving YAML formatting and comments.

- CORE-06.AC1: Given front matter with # draft comment, title: 'Study', author: Jane, and format: typst, changing the title to Fieldwork changes only the title value and retains single quotes where valid.
- CORE-06.AC2: Adding bibliography: paper.references.json to a document without that field appends exactly one line before the closing ---; a document without front matter gets a new front-matter block and its body remains unchanged.
- CORE-06.AC3: Setting toc: true for Typst when format is the scalar typst converts only the format field into a mapping with typst: {toc: true} in block form; every other front-matter line remains unchanged.
- CORE-06.AC4: Invalid YAML disables structured metadata editing, shows the parse error with its line number, and leaves the original YAML available in source mode.
- CORE-06.AC5: Saving the metadata panel without changing any field writes no changes.
- CORE-06.AC6: RTL: Changing only document direction to RTL in front matter containing # note, lang: he, and title: 'Study' adds dir: rtl without changing other lines. Selecting automatic for that document removes only the dir field; Arabic metadata values display RTL in their input fields.
- CORE-06.AC7: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, change only the document title. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

### M4 (8 items completed)

#### LIB-01 — Global canonical CSL-JSON library storage

- Priority: P0
- Dependencies: None
- Diff risk: LOW
- Partial work earlier in: M2a
- Description: Persist every reference in one global library shared by all projects, using validated CSL-JSON as the single source of bibliographic data. LIB-16 enforces bibliographic completeness checks on every write path.

- LIB-01.AC4: Canonical bibliographic metadata lives only in CSL-JSON. A separate identity sidecar stores internal record IDs, generated citekeys, retired keys, and aliases; the search index is fully rebuildable from the global CSL-JSON library.
- LIB-01.AC5: Deleting the search index and restarting rebuilds it from the global CSL-JSON library without losing records or changing identities.
- LIB-01.AC6: Hebrew, Arabic, and accented Latin text survive a storage round trip without changes.
- LIB-01.AC7: RTL: Storing and reloading CSL-JSON records containing כֹּהֵן, דָּנָה and محمد، علي preserves the exact Unicode code points, including niqqud, harakat, and existing directional characters. Derived indexes may normalize search terms but never rewrite the stored CSL-JSON.
- LIB-01.AC8: RIS and BibTeX are import formats, and BibLaTeX is also an optional export format. Any pre-existing RIS library is converted to CSL-JSON in a single atomic migration that preserves citekeys, unknown fields, and a backup of the original file; a failed migration leaves the original library usable.
- LIB-01.AC9: RTL: After importing Hebrew records containing כֹּהֵן and Arabic records containing محمد، علي into the global CSL-JSON library, saving and reloading preserves the exact Unicode code points.
- LIB-01.AC10: The app uses one global library in its application data directory; opening two different projects shows the same references, and a reference added or edited in one project is available in the other.
- LIB-01.AC11: The global store is a UTF-8 CSL-JSON array; each record has a unique id, a CSL type, and bibliographic fields. Repeated authors and keywords retain their order, and custom fields and multiline abstracts survive saving and reloading.
- LIB-01.AC12: A write containing invalid JSON, a record without id or type, or duplicate record IDs is rejected, and the previous stored library remains intact. There is no storage API that persists canonical library metadata as RIS or BibTeX.
- LIB-01.AC13: Structurally valid CSL-JSON records are also checked for bibliographic completeness by LIB-16. Missing recommended content fields do not reject the write; LIB-16 saves and flags those records.

#### LIB-05 — Stable generated citekeys

- Priority: P0
- Dependencies: LIB-01
- Diff risk: MED
- Partial work earlier in: M2a
- Description: Assign each library record a permanent unique citation key hidden from the normal interface.

- LIB-05.AC1: Importing Jane Smith's 2020 article generates smith2020; a second distinct Smith 2020 work generates a different valid key such as smith2020b.
- LIB-05.AC2: Editing the first record's author, year, or title, restarting the app, and regenerating exported bibliographies all retain smith2020; a persisted alias for that record also continues to resolve after restarting.
- LIB-05.AC3: A record without an author or year still receives a valid unique key; Hebrew and Arabic names produce a deterministic valid key, and deleted keys are not reused for different records.
- LIB-05.AC4: Every generated key begins with a letter or underscore, contains only letters, digits, and underscores, is valid Pandoc citation syntax, and does not begin with a reserved cross-reference prefix.
- LIB-05.AC5: Library screens, search results, autocomplete, citation editing, and duplicate review show bibliographic details rather than citekeys; the visual interface never requires the user to type a citekey.
- LIB-05.AC6: An architecture check fails if application code other than the library module assigns citekeys or writes canonical library data.
- LIB-05.AC7: RTL: Citekey generation removes niqqud, Arabic diacritics, and tatweel only for key creation, lowercases Latin text, and applies a versioned deterministic mapping: Hebrew א a, ב b, ג g, ד d, ה h, ו v, ז z, ח h, ט t, י y, כ/ך k, ל l, מ/ם m, נ/ן n, ס s, ע omitted, פ/ף p, צ/ץ ts, ק q, ר r, ש sh, ת t; Arabic ا a, ب b, ت t, ث th, ج j, ح h, خ kh, د d, ذ dh, ر r, ز z, س s, ش sh, ص s, ض d, ط t, ظ z, ع omitted, غ gh, ف f, ق q, ك k, ل l, م m, ن n, ه h, و w, ي y, with hamza forms normalized to their base letter and ة to h. Thus כהן in 2020 gives khn2020 and محمد in 2021 gives mhmd2021. If the author is missing or transliteration yields no ASCII characters, use the same transliteration on the first title word, then fall back to ref2020, or ref if there is no year; collisions receive b, c, and so on, and existing keys never change.

#### LIB-02 — Import RIS files

- Priority: P0
- Dependencies: LIB-01, LIB-05
- Diff risk: LOW
- Description: Import one or more RIS files and report invalid or unsupported records without discarding valid data.

- LIB-02.AC1: Importing a UTF-8 RIS file with three valid records of types JOUR, BOOK, and CHAP creates three global CSL-JSON records of types article-journal, book, and chapter with the same authors, titles, years, and repeated fields.
- LIB-02.AC2: CRLF, LF, and a leading UTF-8 BOM are accepted; continuation lines in AB remain part of the abstract.
- LIB-02.AC3: A file whose second record is malformed imports the first and third records and reports the second record and its starting line; the report includes counts of imported and rejected records.
- LIB-02.AC4: Unknown or unrecognized RIS publication types import as CSL type document, retain the original type in custom metadata, and are flagged in the import report rather than being silently discarded.
- LIB-02.AC5: Canceling an import before commit leaves the library unchanged, and undoing a completed import removes only the records added by that import.
- LIB-02.AC6: RTL: Importing a UTF-8 RIS file with Hebrew and Arabic AU, TI, JO, and AB fields creates records identical to the input fields. An import report containing a Hebrew title and an Arabic author displays each value in its own isolated direction.
- LIB-02.AC7: Unknown RIS tags are retained in the imported record's custom metadata so that no imported field is silently lost; the original RIS file is not modified.

#### LIB-04 — Import CSL-JSON

- Priority: P0
- Dependencies: LIB-01, LIB-05
- Diff risk: LOW
- Description: Validate and import CSL-JSON reference arrays into the global canonical CSL-JSON library.

- LIB-04.AC1: Importing a CSL-JSON article-journal object with two authors, issued date-parts [[2020, 5]], and a DOI stores one article-journal record with both authors in order, the date, and the DOI.
- LIB-04.AC2: A literal corporate author remains a CSL literal corporate author after storage and reloading.
- LIB-04.AC3: Date ranges, approximate dates, and rich-text markup such as <i>Title</i> are preserved in the stored CSL-JSON record.
- LIB-04.AC4: Imported data passes through the same CSL-JSON validation used by every other library write, and the library assigns or resolves the stored id according to LIB-05.
- LIB-04.AC5: Invalid JSON rejects the file with a parse location and creates no partial records; one invalid object in an otherwise valid array is reported separately while valid objects import.
- LIB-04.AC6: RTL: Converting CSL-JSON with a Hebrew personal author, an Arabic literal corporate author, title, and language he or ar preserves those values in CSL-JSON. Regenerating CSL-JSON returns the same personal author fields, corporate author, and language.
- LIB-04.AC7: RTL: Importing CSL-JSON with Hebrew and Arabic authors, a corporate author, and language he or ar stores and reloads those exact values in the global CSL-JSON library.

#### LIB-07 — Generate cited-subset CSL-JSON bibliography

- Priority: P0
- Dependencies: LIB-01, LIB-05
- Diff risk: LOW
- Partial work earlier in: M2a
- Description: Generate one deterministic CSL-JSON bibliography per project containing only the references cited by that project's documents, drawing them from the global library.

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

#### LIB-09 — Duplicate detection during import

- Priority: P0
- Dependencies: LIB-01, LIB-05
- Diff risk: LOW
- Description: Detect likely duplicate references before adding imported records.

- LIB-09.AC1: Two records with DOIs https://doi.org/10.1000/ABC and 10.1000/abc are flagged as duplicates, as are equivalent ISBN-10 and ISBN-13 values for the same edition.
- LIB-09.AC2: Records without identifiers are flagged when normalized first author, title, and year match after ignoring case, punctuation, and diacritics.
- LIB-09.AC3: Two records with different DOIs are not merged automatically merely because their titles are similar; interview records for different anonymized participants remain distinct.
- LIB-09.AC4: Import checks both the existing library and duplicates within the incoming file, and offers keep both, skip, or review for each flagged pair.
- LIB-09.AC5: No duplicate is merged or deleted automatically; keeping both assigns distinct keys.
- LIB-09.AC6: Checking an import of 500 records against 10,000 existing records completes within 3 seconds.
- LIB-09.AC7: RTL: Duplicate detection treats כֹּהֵן and כהן as equivalent, and محمد، العـربية and محمد العربية as equivalent after removing diacritics and tatweel and normalizing punctuation, when year and author also match. The stored records retain their original diacritics, and duplicate review displays each field in its own direction.

#### LIB-08 — Attach the project bibliography on first citation

- Priority: P0
- Dependencies: CORE-06, LIB-07, CORE-10, CORE-01
- Diff risk: MED
- Partial work earlier in: M2a
- Description: Connect a document to its generated CSL-JSON bibliography when the user inserts the first citation.

- LIB-08.AC1: Inserting the first citation into a new standalone document named paper.qmd prepares the generated CSL-JSON bibliography; saving writes paper.references.json containing the cited references and adds only bibliography: paper.references.json for the bibliography metadata. A document in a multi-document Quarto project references that project's single shared CSL-JSON bibliography. No .bib file is created.
- LIB-08.AC2: Inserting a second citation from the same library makes no further front-matter changes.
- LIB-08.AC3: If the document inherits a compatible generated bibliography from _quarto.yml, no document-level bibliography field is added.
- LIB-08.AC4: If the document already declares an external bibliography, the editor preserves it and offers to import it or append the generated bibliography to the existing list; it never silently replaces the existing path.
- LIB-08.AC5: For a new standalone document targeting Typst, the first save or citation ensures format.typst.citeproc: true unless an equivalent effective citeproc setting already exists. Opening an existing document leaves its metadata unchanged; if that document does not use citeproc, the editor offers the explicit conversion in PDF-07.
- LIB-08.AC6: Undoing the first citation restores the document's original front matter exactly.
- LIB-08.AC7: RTL: Inserting the first citation into פרק.qmd or فصل.qmd creates a relative CSL-JSON bibliography with the same Unicode basename and adds only the bibliography metadata. Existing lang: he, lang: ar, and dir fields remain byte-identical.
- LIB-08.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, insert the first citation into a copy of the fixture without bibliography metadata. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- LIB-08.AC9: Saving a second document in the same Quarto project links it to the same project CSL-JSON bibliography, using a path relative to that document; both documents' citations are included in that file.

#### PDF-02 — One-click Typst PDF render

- Priority: P0
- Dependencies: CORE-03, PDF-01, LIB-07, PDF-11, CORE-10, CORE-01
- Diff risk: LOW
- Partial work earlier in: M2b
- Description: Render the current document to PDF through Typst with one button or keyboard shortcut, refreshing the generated CSL-JSON bibliography first.

- PDF-02.AC1: Clicking PDF or pressing Cmd/Ctrl+Shift+R saves pending changes and, for a document without a custom Typst template, runs quarto render <file> --to typst using a direct process invocation with separate arguments.
- PDF-02.AC2: A document path containing spaces, Hebrew characters, and shell metacharacters renders without invoking a shell or executing part of the filename.
- PDF-02.AC3: The process uses the document or Quarto project directory so relative images, bibliography files, and includes resolve as they do from the terminal.
- PDF-02.AC4: Before rendering, the project's generated CSL-JSON bibliography is refreshed from the global CSL-JSON library to contain exactly the project's cited references; unchanged generated files are not rewritten, and rendering does not require or generate an optional BibLaTeX export.
- PDF-02.AC5: Rendering an existing document whose default format is html produces a PDF via --to typst and leaves the saved front matter unchanged apart from edits the user made.
- PDF-02.AC6: A successful render records the resulting PDF path and enables actions to open the PDF or show it in the file manager.
- PDF-02.AC7: RTL: One-click rendering of a Hebrew or Arabic document applies PDF-11 automatically and produces the expected RTL PDF, including connected Arabic text and embedded Hebrew and Arabic fonts. The source .qmd remains unchanged by the render itself.
- PDF-02.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, render the fixture. Rendering itself changes no lines; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- PDF-02.AC9: After saving in the app and closing it, plain quarto render <file> uses Pandoc citeproc and renders the same cited references as the app's preview. If the document lacks an effective citeproc setting, PDF-07 applies citeproc for the in-app render without silently changing the file.
- PDF-02.AC10: Rendering a document containing both a valid citation and [@nosuchkey] exits successfully and produces a PDF. The app reports the Pandoc citeproc warning for the missing citation, and a standalone quarto render of the saved document likewise produces a PDF with a warning.

### M5 (10 items completed)

#### FMT-01 — Inline Markdown input rules

- Priority: P0
- Dependencies: CORE-02, CORE-05, CORE-10
- Diff risk: MED
- Description: Convert typed inline Markdown into bold, italic, strikethrough, and code formatting.

- FMT-01.AC1: Typing **bold**, *italic*, _italic_, ~~removed~~, and inline text enclosed in single backticks displays the corresponding formatting after the closing delimiter is completed.
- FMT-01.AC2: Newly typed formatting saves with the delimiters the user typed: _italic_ remains _italic_ and **bold** remains **bold**.
- FMT-01.AC3: Pressing Backspace immediately after a conversion restores the literal typed Markdown; for example, typing **bold**, then Backspace, restores the eight literal characters **bold**.
- FMT-01.AC4: Text such as snake_case_name, 2 * 3 * 4, and escaped \*stars\* remains literal.
- FMT-01.AC5: Input rules are disabled inside inline code, code cells, math, YAML front matter, shortcodes, and attribute blocks such as {#fig-a .class}.
- FMT-01.AC6: RTL: Typing **שָׁלוֹם** or *العربية* applies the corresponding mark without splitting combining characters. In תחילת **bold Smith** סוף, the bold Latin phrase remains isolated and the paragraph stays RTL; Backspace immediately after conversion restores the literal characters.
- FMT-01.AC7: RStudio comparison: Typing **bold** produces bold text with the same 8 typed characters as RStudio's Markdown shortcut, and one Backspace restores the literal **bold** in the same way; the resulting save changes 0 unrelated lines, whereas RStudio may also rewrite list spacing, escapes, and footnotes.
- FMT-01.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, apply inline formatting to one word. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### FMT-02 — Block Markdown input rules

- Priority: P0
- Dependencies: CORE-02, CORE-05, CORE-10
- Diff risk: HIGH
- Description: Turn typed block prefixes into headings, lists, block quotes, and code blocks.

- FMT-02.AC1: Typing #, ##, or ### followed by a space creates the corresponding heading; typing - , * , or + creates a bullet list that retains the chosen marker.
- FMT-02.AC2: Typing 1. followed by a space creates an ordered list; typing 3. creates an ordered list starting at 3.
- FMT-02.AC3: Typing > followed by a space creates a block quote, and typing a fenced code opening followed by Enter creates a code block that preserves the language.
- FMT-02.AC4: Typing ::: {.callout-note} followed by Enter creates a note callout, and typing {{< does not trigger a heading, list, or quote conversion.
- FMT-02.AC5: Backspace immediately after a block conversion restores the literal prefix.
- FMT-02.AC6: Converting a paragraph inside an existing list changes only that paragraph and its immediate block boundaries; sibling items keep their markers and indentation.
- FMT-02.AC7: RTL: Typing ## followed by a space and שלום creates an RTL heading; typing - or 1. followed by a space and مرحبا creates an RTL list with its marker on the right. Typing > followed by a space and English text creates an LTR quote; changing direction manually uses only the CORE-10 wrapper.
- FMT-02.AC8: RStudio comparison: At the start of an empty paragraph, creating a level-2 heading with ## and Space takes 3 keystrokes, creating a bullet list with - and Space takes 2, and creating a numbered list with 1. and Space takes 3, matching RStudio's Markdown shortcuts; each resulting save changes only the edited block and preserves the original spacing of other lists.
- FMT-02.AC9: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, convert the first paragraph into a heading. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### FMT-03 — Keyboard formatting shortcuts

- Priority: P0
- Dependencies: CORE-02, CORE-05, CORE-10
- Diff risk: MED
- Description: Apply common formatting with standard desktop keyboard shortcuts.

- FMT-03.AC1: Selecting word and pressing Cmd/Ctrl+B saves **word**; pressing it again restores word. Cmd/Ctrl+I applies italics, Cmd/Ctrl+E applies inline code, and Cmd/Ctrl+Shift+X applies strikethrough.
- FMT-03.AC2: Cmd/Ctrl+Alt+1, Cmd/Ctrl+Alt+2, and Cmd/Ctrl+Alt+0 change the current block to heading 1, heading 2, and a normal paragraph.
- FMT-03.AC3: Cmd/Ctrl+Shift+8 toggles a bullet list, Cmd/Ctrl+Shift+7 toggles an ordered list, and Cmd/Ctrl+Shift+B toggles a block quote; conflicts with operating-system shortcuts are shown in the shortcut list.
- FMT-03.AC4: Selecting text with leading or trailing spaces and applying bold places the delimiters around the non-space text, saving a valid Markdown form.
- FMT-03.AC5: Applying bold to a selection whose current formatting uses __existing__ removes the bold marks; undoing that action restores __existing__ exactly.
- FMT-03.AC6: Applying formatting across a citation or cross-reference leaves the citation key and cross-reference identifier unchanged; inline formatting shortcuts do not modify fenced code contents.
- FMT-03.AC7: RTL: With Hebrew and Arabic keyboard layouts active, formatting shortcuts triggered by the same physical key positions as Cmd/Ctrl+B and Cmd/Ctrl+I still apply bold and italic. Applying bold to a Shift-selected range crossing Hebrew, Latin, and Arabic text preserves logical order and combining marks, and formatting a citation does not alter its key.
- FMT-03.AC8: RStudio comparison: With text selected, Cmd/Ctrl+B applies bold in 1 chord and Cmd/Ctrl+Alt+2 creates a level-2 heading in 1 chord, matching RStudio; applying either shortcut to English, Hebrew, or Arabic text produces 0 changes outside the edited lines.
- FMT-03.AC9: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, apply a keyboard formatting shortcut to one word. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### FMT-04 — Slash command menu

- Priority: P0
- Dependencies: CORE-02, CORE-05, CORE-10
- Diff risk: MED
- Description: Open a searchable inline menu of formatting and Quarto insertion commands by typing /.

- FMT-04.AC1: Typing / at the start of an empty paragraph or after whitespace opens a menu; the menu supports registering commands for headings, bullet list, numbered list, quote, code block, code cell, callout, div, footnote, image, table, citation, and cross-reference, and shows only commands whose underlying features are installed.
- FMT-04.AC2: Typing /cal or /clout filters to callout commands through fuzzy subsequence matching; Arrow keys and Enter select a command, remove the typed query, and insert the chosen block. An exact prefix match ranks above a looser fuzzy match.
- FMT-04.AC3: Escape closes the menu and leaves /cal as literal text; one undo after selecting a command restores the text before the command.
- FMT-04.AC4: Typing and/or, a URL https://example.com/a, or / inside code, math, shortcodes, and YAML does not open the menu.
- FMT-04.AC5: The menu is non-modal and keeps keyboard focus in the editor; when CIT-01 is installed, choosing Citation starts the same inline citation flow as typing [@. Cmd/Ctrl+/ also opens the same menu at any position in a paragraph.
- FMT-04.AC6: RTL: Typing / after whitespace in Hebrew and Arabic paragraphs opens the slash menu with its right edge at the caret, fully within the viewport. The menu accepts both English command names and Hebrew and Arabic aliases, such as כותרת and عنوان for headings; Up/Down select commands and Escape restores focus to the same logical position.
- FMT-04.AC7: RStudio comparison: After whitespace in the middle of an existing paragraph, typing /cal and pressing Enter inserts a note callout in at most 5 keystrokes, with 0 modal dialogs and without creating a new line first. RStudio: about 9 keystrokes using Cmd/Ctrl+/, callout, and Enter, followed by 1 modal dialog (reconstructed from docs/source, not measured).
- FMT-04.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, insert a heading using the slash menu. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### FMT-05 — Paste URLs as links

- Priority: P1
- Dependencies: CORE-02, CORE-05, CORE-10
- Diff risk: LOW
- Description: Turn a pasted URL into a link on selected text or preserve it as a plain URL.

- FMT-05.AC1: Selecting methods and pasting https://example.org saves [methods](https://example.org).
- FMT-05.AC2: Pasting https://example.org into an empty position inserts the plain URL without adding unnecessary link markup.
- FMT-05.AC3: Pasting a URL into a code cell, inline code, or a shortcode inserts the literal URL.
- FMT-05.AC4: Selecting only methods in methods [@smith2020] and pasting https://example.org saves [methods](https://example.org) [@smith2020].
- FMT-05.AC5: Paste as plain text with Cmd/Ctrl+Shift+V always inserts the clipboard's plain-text content without creating a link.
- FMT-05.AC6: A javascript: URL pasted over selected text is not saved as an active link.
- FMT-05.AC7: RTL: Pasting https://example.com/a?b=1 over selected Hebrew text מחקר saves [מחקר](https://example.com/a?b=1). In a Hebrew or Arabic paragraph, both linked text and a plain pasted URL remain isolated so the URL's characters and adjacent punctuation display in the correct order.
- FMT-05.AC8: RStudio comparison: With text selected, pasting a URL creates a link in at most 1 paste chord, with 0 modal dialogs. This matches RStudio's 1 paste chord, which cannot be reduced while still inserting the link, and avoids the 1 modal dialog opened by RStudio's Cmd/Ctrl+K link command (reconstructed from docs/source, not measured).
- FMT-05.AC9: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, paste a URL onto one selected word. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### FMT-07 — Callouts and fenced divs

- Priority: P0
- Dependencies: CORE-02, CORE-05, CORE-10
- Diff risk: MED
- Description: Insert, display, and edit Quarto callouts and fenced divs visually.

- FMT-07.AC1: Creating a new note callout titled Interview excerpt with body text Quote saves exactly these lines: ::: {.callout-note}, blank line, ## Interview excerpt, blank line, Quote, blank line, :::.
- FMT-07.AC2: An existing callout written with four colons, a title given by a first heading, and attributes in a different order displays correctly and saves unchanged if untouched.
- FMT-07.AC3: Changing only a callout's type from callout-note to callout-tip changes only that class token.
- FMT-07.AC4: Nesting a callout inside a div preserves distinct boundaries; moving a block out of a div changes only the moved block and necessary fences.
- FMT-07.AC5: The user can type ordinary text, lists, and citations inside a callout, and pressing Enter twice in an empty final paragraph exits the callout without deleting its contents.
- FMT-07.AC6: RTL: A callout whose first prose is Arabic displays RTL, including its title when that title is Arabic; an explicitly RTL callout passes its direction to empty child blocks. Nested ::: {dir="ltr"} content remains LTR, and changing the outer callout's direction modifies only the outer opening attribute.
- FMT-07.AC7: RStudio comparison: Inserting a note callout and later changing its type to tip takes at most 4 actions, with 0 modal dialogs: insert a default note callout from its insertion control, open the callout's inline type control, and choose Tip. RStudio: about 6 actions and 2 modal dialogs (reconstructed from docs/source, not measured).
- FMT-07.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, change the type of the fixture's callout. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### FMT-08 — Code cells and literal code editing

- Priority: P1
- Dependencies: CORE-02, CORE-05, CORE-10
- Diff risk: MED
- Description: Edit executable code cells, static code blocks, and raw blocks without applying prose formatting.

- FMT-08.AC1: Inserting an R code cell saves a fenced block beginning with ```{r} and ending with ```; Python and other installed languages can be selected.
- FMT-08.AC2: Cell options such as #| label: fig-map, #| echo: false, and #| fig-cap: "Map" are preserved in their original order and displayed as editable options.
- FMT-08.AC3: Typing **x**, @smith2020, /heading, or - inside a code cell inserts literal characters; Tab inserts the cell's indentation rather than moving focus.
- FMT-08.AC4: Changing one line of a code cell saves a diff limited to that line.
- FMT-08.AC5: Pasting code containing a triple-backtick fence into a new code block creates a longer enclosing fence so the content remains inside the block.
- FMT-08.AC6: Raw blocks such as ```{=typst} and shortcodes {{< include _appendix.qmd >}} remain intact when adjacent prose is edited.
- FMT-08.AC7: An unattributed fenced code block delimited by three backticks remains a fenced code block after opening, saving, and editing another paragraph; it is not converted into an indented code block.
- FMT-08.AC8: RTL: Inside a Hebrew or Arabic document, code cells and raw Typst blocks remain LTR with code punctuation in logical order. A Hebrew or Arabic string literal inside code preserves its exact characters and combining marks; pressing Tab inserts code indentation, and direction shortcuts do not wrap or rewrite code cells.
- FMT-08.AC9: RStudio comparison: Pressing Alt+Cmd/Ctrl+I inserts an R code cell in at most 1 chord, with 0 modal dialogs. This matches RStudio's 1-chord shortcut, which cannot be reduced while still inserting a cell, and beats RStudio's 6-keystroke Markdown route; a subsequent save preserves existing unattributed fences, whereas RStudio may convert them to indented code (reconstructed from docs/source, not measured).
- FMT-08.AC10: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, edit one line inside the fixture's code cell. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### FMT-09 — List editing and indentation

- Priority: P1
- Dependencies: CORE-02, CORE-05, FMT-02, CORE-10
- Diff risk: HIGH
- Description: Provide notes-app behavior for creating, nesting, and ending list items.

- FMT-09.AC1: Pressing Enter at the end of - Interview creates a new item using -; pressing Enter on an empty nested item moves out one level, and pressing Enter on an empty top-level item exits the list.
- FMT-09.AC2: Tab and Shift+Tab indent and outdent the selected list item, preserving child content and any citations inside it.
- FMT-09.AC3: Inserting an item into a list written as 1., 1., 1. preserves the repeated-marker style; inserting into an incrementing list changes only the numbering needed for subsequent items in that list.
- FMT-09.AC4: A list using * markers keeps * when a new item is added, even if the default marker for new lists is -.
- FMT-09.AC5: Nested lists use enough indentation to remain valid Pandoc Markdown, and converting the saved document recognizes the same nesting.
- FMT-09.AC6: Adding an item to one list leaves separate lists elsewhere in the document unchanged.
- FMT-09.AC7: RTL: RTL list markers and nested indentation appear on the right; an English nested item detects LTR independently. Tab and Shift+Tab indent and outdent the selected RTL item without changing sibling markers, and Arrow keys move through items according to CORE-10.
- FMT-09.AC8: RStudio comparison: Adding an item with Enter to a list using one space after each bullet preserves one-space markers throughout the list, with 0 changes to existing item lines; RStudio documents rewriting list bullets to use three spaces.
- FMT-09.AC9: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, add one item to the fixture's list. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### FMT-12 — Footnotes and inline notes

- Priority: P0
- Dependencies: CORE-02, CORE-05, CORE-10
- Diff risk: MED
- Description: Create and edit footnotes used for interview notes and explanatory commentary.

- FMT-12.AC1: The slash command Footnote inserts an empty footnote at the cursor and focuses its editable content.
- FMT-12.AC2: Existing [^1] references with separate definitions and inline ^[note] footnotes retain their original form on save.
- FMT-12.AC3: Editing one footnote changes only that footnote's text; inserting a new footnote does not renumber existing footnote labels.
- FMT-12.AC4: A footnote can contain a citation inserted with the same [@ autocomplete.
- FMT-12.AC5: Deleting a footnote reference retains its separate definition unless the user explicitly deletes it, and shows a non-blocking warning for the unused definition.
- FMT-12.AC6: Shift+Cmd/Ctrl+F7 inserts an inline footnote and edits its text in place on the document line, without moving focus to a separate pane.
- FMT-12.AC7: RTL: A footnote attached to Hebrew or Arabic text appears next to the correct visual position of its preceding word. Its inline content detects Hebrew or Arabic direction automatically and accepts manual direction overrides; Shift-selecting across the footnote reference selects it as a unit.
- FMT-12.AC8: RStudio comparison: Shift+Cmd/Ctrl+F7 inserts a footnote in 1 chord, matching RStudio, and the footnote is edited on the document line with 0 context switches; RStudio moves footnote editing to a pane below the document. The saved inline footnote remains inline, whereas RStudio converts inline footnotes to numbered footnotes.
- FMT-12.AC9: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, edit the text of the inline footnote. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### FMT-06 — Smart paste of Markdown and rich text

- Priority: P0
- Dependencies: CORE-02, CORE-05, CORE-10
- Diff risk: HIGH
- Description: Paste Markdown and sanitized rich text while preserving Quarto syntax and existing document formatting.

- FMT-06.AC1: Pasting plain text consisting of the line ## Findings, a blank line, - One, and - Two creates a heading and a bullet list; pasting a snippet containing ::: {.callout-warning}, {{< meta title >}}, @fig-map, and a fenced {r} cell preserves those constructs.
- FMT-06.AC2: Copying a selection from within the editor and pasting it into another position preserves the copied source Markdown exactly when it consists of complete blocks or complete inline elements.
- FMT-06.AC3: Pasting HTML containing <b>bold</b>, <i>italic</i>, and a link creates the corresponding Markdown; scripts, inline colors, fonts, and tracking attributes are discarded.
- FMT-06.AC4: Pasting one paragraph between two existing paragraphs leaves both existing paragraphs byte-identical.
- FMT-06.AC5: Paste as plain text inserts literal characters and escapes only characters needed to keep the rendered meaning literal.
- FMT-06.AC6: Copying from the visual editor places Pandoc Markdown in the plain-text clipboard and formatted HTML in the HTML clipboard; internal copies retain citation keys, while external HTML contains rendered citation text.
- FMT-06.AC7: RTL: Pasting HTML <p dir="rtl">English title</p> between two paragraphs preserves the explicit direction as one ::: {dir="rtl"} wrapper; pasting automatically directed Hebrew or Arabic HTML adds no wrapper. Copying and pasting כהן Smith محمد retains logical Unicode order and does not add bidi controls.
- FMT-06.AC8: RStudio comparison: Pasting a Markdown excerpt containing a single-space bullet list, an inline footnote, and a reference link takes 1 paste chord and preserves all 3 constructs when saved; 0 rewrites are allowed, whereas RStudio's documented round trip may rewrite each construct.
- FMT-06.AC9: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, paste one sentence into the first paragraph. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

### M5L (12 items completed)

#### FMT-14 — Project layout extension and Typst filter

- Priority: P0
- Dependencies: CORE-01, CORE-10, CORE-06, PDF-02, PDF-11, FMT-07
- Diff risk: MED
- Description: Ship paragraph and page layout as a project-local Quarto extension whose Lua filter translates standard div classes and attributes for Typst.

- FMT-14.AC1: The first use of a layout feature copies _extensions/editor-layout/ into the project, including _extension.yml, layout.lua, and the project-level style definitions in styles.yml, and adds editor-layout to filters in _quarto.yml for a project or in the document front matter for a standalone file. Existing filters remain in their original relative order.
- FMT-14.AC2: Rendering fixtures with divs .align-center, .align-start, .align-end, .justify, .noindent, and .blockquote-single produces the corresponding Typst wrappers and formatted PDF. The filter extends the behavior tested in evidence/layout-test/layout.lua; a regression fixture confirms that unfiltered Quarto Typst output drops div classes and style and custom-style attributes.
- FMT-14.AC3: The filter reads project-level style definitions from _extensions/editor-layout/styles.yml. Nested divs preserve their boundaries, direct-formatting attributes override named-style values without affecting following paragraphs, existing direction divs continue to work, and unknown classes are preserved.
- FMT-14.AC4: No layout feature inserts raw Typst into the document body. HTML export of the same document succeeds and retains all document text.
- FMT-14.AC5: Installing the extension again neither duplicates the filters entry nor overwrites user-modified style definitions; an incompatible existing extension produces an inline warning.
- FMT-14.AC6: RTL: In Hebrew and Arabic documents, direction-dependent layout controls mirror; .align-start places text at the right edge and .align-end at the left edge, while an embedded English paragraph uses the opposite edges. The filter passes inside and outside margins through according to the binding side.
- FMT-14.AC7: Round trip: Open and save an unmodified fixture containing this feature, including existing layout wrappers and YAML comments; the saved file is byte-identical. Then apply the Centered style to one paragraph in a standalone document that does not yet use the extension, adding only that paragraph's wrapper and the layout filter entry to YAML; only the touched lines change, plus the minimal blank separators required for a newly inserted block, and list spacing, escapes, footnotes, and unrelated layout settings remain unchanged.
- FMT-14.AC8: Standalone render: After saving, close the app and run plain quarto render paper.qmd in the project; the resulting PDF is visually identical to the app's Typst PDF for the same fixture, with the same page count, text positions, and fonts.
- FMT-14.AC9: RStudio baseline — reconstructed from docs/source, not measured: RStudio takes 4 steps: (1) create a Lua filter, (2) write the mapping from div classes to Typst, (3) add the filter to filters in YAML, and (4) wrap the paragraph in a styled div. In this editor, applying the first style takes 2 actions and installs the extension automatically. The editor completes the same task in the editing surface or an inline panel, without a modal dialog.

#### FMT-16 — Margins, binding, and mirrored pages

- Priority: P0
- Dependencies: CORE-01, CORE-10, FMT-14, CORE-06, PDF-11
- Diff risk: MED
- Description: Configure page margins and mirrored inside and outside margins for left- or right-bound documents.

- FMT-16.AC1: Setting equal side margins without binding writes the standard Quarto YAML margin field, for example top: 2cm, bottom: 2cm, and x: 2.5cm.
- FMT-16.AC2: Enabling right binding with inside 4 cm and outside 1.5 cm writes binding: right and margin: (inside: 4cm, outside: 1.5cm, y: 2cm) as a Typst #set page rule through format.typst.include-before-body. In a three-page test, odd pages have the 4 cm margin on the right and even pages have it on the left; left binding reverses these sides.
- FMT-16.AC3: Regression test: binding and mirrored margins are emitted only under include-before-body and never under include-in-header. The rendered PDF retains the configured margins after Quarto's template applies its own page settings.
- FMT-16.AC4: Entering or encountering physical left or right margins in an RTL document displays a warning and offers conversion to inside and outside margins; the document changes only if the user accepts.
- FMT-16.AC5: Adding a 1 cm gutter increases the inside margin by 1 cm and leaves the outside margin unchanged. Editing or disabling binding preserves other user-authored include-before-body entries.
- FMT-16.AC6: RTL: Hebrew and Arabic documents default to right binding when mirrored margins are enabled, and English documents default to left binding; the user can change this choice. The margin panel mirrors in Hebrew and Arabic UI modes, with logical paragraph Start and End independent of the physical Inside and Outside margins, and any physical left or right margin triggers a warning.
- FMT-16.AC7: Round trip: Open and save an unmodified fixture containing this feature, including existing layout wrappers and YAML comments; the saved file is byte-identical. Then change the inside margin from 4 cm to 3.5 cm; only the touched lines change, plus the minimal blank separators required for a newly inserted block, and list spacing, escapes, footnotes, and unrelated layout settings remain unchanged.
- FMT-16.AC8: Standalone render: After saving, close the app and run plain quarto render paper.qmd in the project; the resulting PDF is visually identical to the app's Typst PDF for the same fixture, with the same page count, text positions, and fonts.
- FMT-16.AC9: RStudio baseline — reconstructed from docs/source, not measured: RStudio takes 3 steps: (1) open the YAML block, (2) add include-before-body, and (3) type the raw Typst #set page rule with binding, inside, and outside margins. Plain margins take 2 steps: open YAML and type margin. In this editor, the user sets binding and mirrored margins in the panel. The editor completes the same task in the editing surface or an inline panel, without a modal dialog.

#### FMT-17 — Document line spacing

- Priority: P0
- Dependencies: CORE-01, CORE-10, FMT-14, CORE-06
- Diff risk: LOW
- Description: Set single, 1.5, or double line spacing for the document through standard Quarto YAML.

- FMT-17.AC1: Selecting single, 1.5, or double line spacing writes linestretch: 1, linestretch: 1.5, or linestretch: 2 respectively.
- FMT-17.AC2: Measured baseline distances in three otherwise identical test PDFs increase from single to 1.5 to double spacing.
- FMT-17.AC3: The panel accepts a custom positive line-spacing value and rejects zero, negative, or nonnumeric values without changing the document.
- FMT-17.AC4: Resetting line spacing removes the document override and restores the inherited project or template value.
- FMT-17.AC5: RTL: The line-spacing control is mirrored within the Hebrew and Arabic UI, and changing spacing preserves Start and End alignment and Inside and Outside margins. Hebrew text with niqqud and Arabic text retain their characters and joins at each spacing setting.
- FMT-17.AC6: Round trip: Open and save an unmodified fixture containing this feature, including existing layout wrappers and YAML comments; the saved file is byte-identical. Then change double line spacing to 1.5; only the touched lines change, plus the minimal blank separators required for a newly inserted block, and list spacing, escapes, footnotes, and unrelated layout settings remain unchanged.
- FMT-17.AC7: Standalone render: After saving, close the app and run plain quarto render paper.qmd in the project; the resulting PDF is visually identical to the app's Typst PDF for the same fixture, with the same page count, text positions, and fonts.
- FMT-17.AC8: RStudio baseline — reconstructed from docs/source, not measured: RStudio takes 2 steps: (1) open the YAML block and (2) type linestretch: 2. In this editor, the user opens Page Setup and selects a named line-spacing option. The editor completes the same task in the editing surface or an inline panel, without a modal dialog.

#### FMT-18 — First-line paragraph indents

- Priority: P0
- Dependencies: CORE-01, CORE-10, FMT-14, CORE-06, PDF-11
- Diff risk: MED
- Description: Set the first-line indent of the default body style and allow individual paragraphs to override it.

- FMT-18.AC1: Setting a first-line indent of 1.5 em stores that value in the default body style in the project layout extension and causes the filter to emit par(first-line-indent: (amount: 1.5em, all: true)); every body paragraph, including the first paragraph after a heading, starts 1.5 em from its start edge. The feature does not rely on the YAML indent option, which Typst ignores.
- FMT-18.AC2: Applying No indent wraps the selected paragraph in ::: {.noindent} and :::; adjacent paragraphs retain their first-line indent.
- FMT-18.AC3: Setting a different first-line indent on a selected paragraph writes first-line-indent on its div and displays that the direct setting overrides the paragraph style.
- FMT-18.AC4: Resetting the document default to 0 em removes first-line indents without changing line spacing.
- FMT-18.AC5: RTL: A 1.5 em first-line indent starts from the right Start edge in Hebrew and Arabic paragraphs and from the left Start edge in English paragraphs, and leaves the End edge unchanged. The indent icon mirrors in the RTL toolbar, and the indent remains measured from the Start edge on facing pages where Inside and Outside margins alternate.
- FMT-18.AC6: Round trip: Open and save an unmodified fixture containing this feature, including existing layout wrappers and YAML comments; the saved file is byte-identical. Then change the first-line indent of one paragraph from 1.5 em to 2 em; only the touched lines change, plus the minimal blank separators required for a newly inserted block, and list spacing, escapes, footnotes, and unrelated layout settings remain unchanged.
- FMT-18.AC7: Standalone render: After saving, close the app and run plain quarto render paper.qmd in the project; the resulting PDF is visually identical to the app's Typst PDF for the same fixture, with the same page count, text positions, and fonts.
- FMT-18.AC8: RStudio baseline — reconstructed from docs/source, not measured: RStudio takes 3 steps: (1) open the YAML block, (2) add a Typst include, and (3) type raw Typst #set par(first-line-indent: ...); a per-paragraph exception adds 1 further step to wrap that paragraph and requires a filter. In this editor, enter the document indent or apply No indent to a paragraph. The editor completes the same task in the editing surface or an inline panel, without a modal dialog.

#### FMT-23 — Block quote indentation and spacing

- Priority: P0
- Dependencies: CORE-01, CORE-10, FMT-14
- Diff risk: MED
- Description: Set block quote indentation, line spacing, and spacing before and after quotes. Individual quotes can store indent-start as a direct-formatting attribute on their wrapper.

- FMT-23.AC1: The default block quote style defines start indent, end indent, line spacing, and spacing before and after in the project layout extension. Setting these to 1.5 cm, 1 cm, single spacing, 6 pt, and 6 pt renders a Markdown block quote with those measurements.
- FMT-23.AC2: In a double-spaced document, wrapping an interview quotation in ::: {.blockquote-single} renders that quotation with single spacing while surrounding body paragraphs remain double-spaced.
- FMT-23.AC3: A nested quotation adds its start indent to the outer quotation's indent, and quotations containing lists preserve the list structure.
- FMT-23.AC4: Changing the default block quote style updates Markdown block quotes and equivalent quote divs without rewriting existing quote text.
- FMT-23.AC5: RTL: A Hebrew or Arabic block quote indents 1.5 cm from the right Start edge and 1 cm from the left End edge; an English block quote in the same document indents from the left. The controls mirror in RTL UI, and the quote remains inside the text area defined by Inside and Outside margins on facing pages.
- FMT-23.AC6: Round trip: Open and save an unmodified fixture containing this feature, including existing layout wrappers and YAML comments; the saved file is byte-identical. Then change the start indent of one block quote by editing its wrapper attribute; only the touched lines change, plus the minimal blank separators required for a newly inserted block, and list spacing, escapes, footnotes, and unrelated layout settings remain unchanged.
- FMT-23.AC7: Standalone render: After saving, close the app and run plain quarto render paper.qmd in the project; the resulting PDF is visually identical to the app's Typst PDF for the same fixture, with the same page count, text positions, and fonts.
- FMT-23.AC8: RStudio baseline — reconstructed from docs/source, not measured: RStudio takes 3 steps: (1) open the YAML block, (2) add include-in-header, and (3) type a raw Typst #show quote.where(block: true) rule; a different setting for one quote requires 1 additional step to wrap that quote plus a filter. In this editor, apply Single-spaced block quote or enter the quote settings. The editor completes the same task in the editing surface or an inline panel, without a modal dialog.

#### FMT-24 — Page numbering with Roman front matter

- Priority: P0
- Dependencies: CORE-01, CORE-10, FMT-14, CORE-06, PDF-11
- Diff risk: MED
- Description: Configure page-number styles and positions and switch from Roman-numbered front matter to Arabic-numbered main text.

- FMT-24.AC1: Selecting Roman, Arabic, or no page numbers writes page-numbering: "i", page-numbering: "1", or page-numbering: false.
- FMT-24.AC2: Marking the beginning of the main text wraps the main text in a fenced div with class .main-matter. The filter emits a page break, #set page(numbering: "1"), and #counter(page).update(1); a fixture with two front-matter pages and two main pages renders i, ii, 1, 2.
- FMT-24.AC3: The user can place page numbers at top or bottom and at Start, Center, or End; the extension renders the position using Typst number-align without writing raw Typst into the body.
- FMT-24.AC4: Removing the main-text marker restores continuous document-wide numbering, and one undo restores the marker.
- FMT-24.AC5: RTL: In Hebrew and Arabic documents, Start places the page number on the right and End places it on the left, with the reverse in English documents. The numbering controls mirror in RTL UI, and an optional Outside position places numbers on the outside edge of facing pages according to the binding side while leaving the Inside edge clear.
- FMT-24.AC6: Round trip: Open and save an unmodified fixture containing this feature, including existing layout wrappers and YAML comments; the saved file is byte-identical. Then add a main-text numbering wrapper around an existing chapter, in a document that already uses Roman numbering; only the touched lines change, plus the minimal blank separators required for a newly inserted block, and list spacing, escapes, footnotes, and unrelated layout settings remain unchanged.
- FMT-24.AC7: Standalone render: After saving, close the app and run plain quarto render paper.qmd in the project; the resulting PDF is visually identical to the app's Typst PDF for the same fixture, with the same page count, text positions, and fonts.
- FMT-24.AC8: RStudio baseline — reconstructed from docs/source, not measured: RStudio takes 4 steps: (1) set page-numbering to i in YAML, (2) insert a raw Typst block, (3) type the page break and numbering change, and (4) type the page-counter reset; changing the number position adds 1 raw Typst setting. In this editor, choose the numbering scheme and mark the main text. The editor completes the same task in the editing surface or an inline panel, without a modal dialog.

#### FMT-19 — Direct paragraph alignment and justification

- Priority: P1
- Dependencies: CORE-01, CORE-10, FMT-14
- Diff risk: MED
- Description: Apply direct alignment to selected paragraphs using logical start, center, end, and justified settings.

- FMT-19.AC1: Selecting a paragraph and clicking Align center wraps it in ::: {.align-center} and :::; choosing Align start, Align end, or Justified stores .align-start, .align-end, or .justify respectively.
- FMT-19.AC2: Each alignment has a configurable keyboard shortcut and applies to every selected paragraph in one undoable action. Changing alignment replaces the existing alignment class instead of adding a nested wrapper.
- FMT-19.AC3: Applying direct alignment to a paragraph with a named style adds the override to its existing wrapper and displays an override indicator, such as Body text + Center.
- FMT-19.AC4: Arabic kashida justification remains visible but disabled, with the one-line reason: Typst does not support Arabic kashida justification; Arabic is justified using word spacing until Typst issue #195 is resolved. Justified Arabic text reaches both edges through word spacing without inserting U+0640.
- FMT-19.AC5: RTL: In Hebrew and Arabic paragraphs, the Align start button and its label mirror to indicate the right side, and Align end mirrors to indicate the left side; the same stored class changes visual side when paragraph direction changes. The alignment remains relative to the text area between Inside and Outside margins on every page.
- FMT-19.AC6: Round trip: Open and save an unmodified fixture containing this feature, including existing layout wrappers and YAML comments; the saved file is byte-identical. Then change one paragraph from center alignment to start alignment; only the touched lines change, plus the minimal blank separators required for a newly inserted block, and list spacing, escapes, footnotes, and unrelated layout settings remain unchanged.
- FMT-19.AC7: Standalone render: After saving, close the app and run plain quarto render paper.qmd in the project; the resulting PDF is visually identical to the app's Typst PDF for the same fixture, with the same page count, text positions, and fonts.
- FMT-19.AC8: RStudio baseline — reconstructed from docs/source, not measured: RStudio takes 4 steps: (1) wrap the paragraph in a div with a class, (2) create a Lua filter mapping that class, (3) register the filter in YAML, and (4) render to verify the alignment; alternatively, write a raw Typst alignment block in 3 steps consisting of the opening fence, the Typst instruction, and the closing fence around the content. In this editor, one toolbar click or shortcut applies alignment. The editor completes the same task in the editing surface or an inline panel, without a modal dialog.

#### FMT-20 — Direct indents, paragraph spacing, and keep-with-next

- Priority: P1
- Dependencies: CORE-01, CORE-10, FMT-14
- Diff risk: MED
- Description: Apply direct start and end indents, spacing before and after, and keep-with-next settings to selected paragraphs.

- FMT-20.AC1: Setting start indent to 1 cm, end indent to 0.5 cm, spacing before to 6 pt, and spacing after to 12 pt writes indent-start, indent-end, space-before, and space-after attributes on the paragraph's div; the filter renders those values in Typst.
- FMT-20.AC2: Enabling Keep with next writes keep-with-next="true" and renders a Typst block with sticky: true; when the paragraph falls at the bottom of a test page, it moves to the next page together with the following paragraph.
- FMT-20.AC3: Direct values override the named paragraph style, and the editor marks the paragraph as having direct formatting. Clear direct formatting removes only override attributes and retains the named style.
- FMT-20.AC4: Negative or invalid values are rejected with an inline message and leave the document unchanged. Applying the same setting to several selected paragraphs is one undoable action.
- FMT-20.AC5: RTL: In Hebrew and Arabic paragraphs, Increase start indent moves text inward from the right edge and Increase end indent moves it inward from the left edge; the icons mirror accordingly. The same attributes are measured from the text area on facing pages regardless of which side is the Inside or Outside margin.
- FMT-20.AC6: Round trip: Open and save an unmodified fixture containing this feature, including existing layout wrappers and YAML comments; the saved file is byte-identical. Then change the spacing after one paragraph from 12 pt to 18 pt; only the touched lines change, plus the minimal blank separators required for a newly inserted block, and list spacing, escapes, footnotes, and unrelated layout settings remain unchanged.
- FMT-20.AC7: Standalone render: After saving, close the app and run plain quarto render paper.qmd in the project; the resulting PDF is visually identical to the app's Typst PDF for the same fixture, with the same page count, text positions, and fonts.
- FMT-20.AC8: RStudio baseline — reconstructed from docs/source, not measured: RStudio takes 3 steps per type of change: (1) place the cursor around the paragraph or open YAML, (2) add a raw Typst block, include, or div with a filter, and (3) type the Typst pad, block, or par setting. Keep with next requires block(sticky: true) through the same route. In this editor, enter each value in the paragraph panel or use its shortcut. The editor completes the same task in the editing surface or an inline panel, without a modal dialog.

#### FMT-21 — Named paragraph styles pane

- Priority: P1
- Dependencies: CORE-01, CORE-10, FMT-14, CORE-06
- Diff risk: MED
- Description: Let users apply and edit named paragraph styles as the primary way to format paragraphs.

- FMT-21.AC1: The Styles pane lists Body, No indent, Centered, Start-aligned, and Single-spaced block quote, and selecting a paragraph highlights its current style. Applying a style writes ::: {.noindent}, ::: {.align-center}, or ::: {.blockquote-single} as appropriate.
- FMT-21.AC2: Creating or editing a named style writes its definition only to the project-level _extensions/editor-layout/styles.yml; every paragraph using that class updates in the editor and PDF, and no .qmd body changes.
- FMT-21.AC3: Styles can define alignment, first-line and lateral indents, line spacing, spacing before and after, and keep-with-next. Direct formatting takes precedence and is shown as an override that the user can clear to return to the style.
- FMT-21.AC4: Applying a different style replaces the previous named-style class while preserving unrelated classes and direction attributes.
- FMT-21.AC5: Deleting a style that is in use requires confirmation and lists affected paragraphs; duplicate class names are rejected with an inline error.
- FMT-21.AC6: RTL: The Styles pane mirrors in Hebrew and Arabic UI modes, and Hebrew and Arabic style names display in RTL and save as UTF-8. Style previews show logical Start and End alignment for the selected paragraph's direction, while page-level previews retain the document's Inside and Outside margins.
- FMT-21.AC7: Round trip: Open and save an unmodified fixture containing this feature, including existing layout wrappers and YAML comments; the saved file is byte-identical. Then switch one paragraph from the Centered style to the No indent style; only the touched lines change, plus the minimal blank separators required for a newly inserted block, and list spacing, escapes, footnotes, and unrelated layout settings remain unchanged.
- FMT-21.AC8: Standalone render: After saving, close the app and run plain quarto render paper.qmd in the project; the resulting PDF is visually identical to the app's Typst PDF for the same fixture, with the same page count, text positions, and fonts.
- FMT-21.AC9: RStudio baseline — reconstructed from docs/source, not measured: RStudio takes 3 steps: (1) write a class on a div, (2) create or edit a Lua filter mapping that class, and (3) register the filter in YAML. RStudio has no named paragraph styles. In this editor, apply an existing named style with 1 click. The editor completes the same task in the editing surface or an inline panel, without a modal dialog.

#### FMT-25 — Running headers and footers

- Priority: P1
- Dependencies: CORE-01, CORE-10, FMT-14, CORE-06, FMT-24
- Diff risk: MED
- Description: Add and edit running headers and footers through document metadata and the project layout extension.

- FMT-25.AC1: Setting a header to the document title and a footer to custom text stores those settings under editor-layout in document YAML and renders them through the extension on every applicable page; document settings override defaults in the project configuration.
- FMT-25.AC2: Enabling Different first page suppresses or changes the header and footer on the first page only.
- FMT-25.AC3: Adding footer text preserves existing page numbers; the generated footer combines both elements and does not emit footer: none, which removed page numbers in the layout tests.
- FMT-25.AC4: Clearing the header removes only the header setting and leaves the footer, page numbering, and body unchanged.
- FMT-25.AC5: RTL: In Hebrew and Arabic documents, a header aligned to Start appears on the right and a footer aligned to End appears on the left, and the header controls mirror. Mixed Hebrew, Arabic, and Latin header text renders in the correct direction; alternating headers can place chapter titles on the Outside edge and leave the Inside edge of facing pages clear.
- FMT-25.AC6: Round trip: Open and save an unmodified fixture containing this feature, including existing layout wrappers and YAML comments; the saved file is byte-identical. Then change the text of the running header; only the touched lines change, plus the minimal blank separators required for a newly inserted block, and list spacing, escapes, footnotes, and unrelated layout settings remain unchanged.
- FMT-25.AC7: Standalone render: After saving, close the app and run plain quarto render paper.qmd in the project; the resulting PDF is visually identical to the app's Typst PDF for the same fixture, with the same page count, text positions, and fonts.
- FMT-25.AC8: RStudio baseline — reconstructed from docs/source, not measured: RStudio takes 3 steps: (1) open the YAML block, (2) add include-in-header, and (3) type raw Typst #set page(header: ...); adding a footer that preserves page numbers requires 1 further raw Typst setting. In this editor, enter the header or footer text in Page Setup. The editor completes the same task in the editing surface or an inline panel, without a modal dialog.

#### FMT-28 — Mixed portrait and landscape sections

- Priority: P1
- Dependencies: CORE-01, CORE-10, FMT-14
- Diff risk: MED
- Description: Place selected content on landscape pages within a portrait document and restore the previous orientation afterward.

- FMT-28.AC1: Selecting a wide table and choosing Landscape section wraps it in ::: {.landscape} and :::; the filter emits #set page(flipped: true), the content, and #set page(flipped: false), with page breaks as needed to isolate the landscape content.
- FMT-28.AC2: A portrait–landscape–portrait fixture produces the corresponding PDF page dimensions, and page numbering continues across the orientation changes.
- FMT-28.AC3: Regression test: the generated Typst uses #set page(flipped: true) and #set page(flipped: false) and never emits #pagebreak(flipped: ...); the PDF renders without an unexpected-argument error.
- FMT-28.AC4: Removing landscape orientation unwraps the content and restores portrait pages without deleting the table.
- FMT-28.AC5: RTL: Hebrew and Arabic landscape sections retain RTL direction and logical Start and End alignment. Mirrored Inside and Outside margins continue to follow the binding side on landscape pages, and the orientation controls mirror with the panel in RTL UI.
- FMT-28.AC6: Round trip: Open and save an unmodified fixture containing this feature, including existing layout wrappers and YAML comments; the saved file is byte-identical. Then remove the landscape wrapper from one existing section; only the touched lines change, plus the minimal blank separators required for a newly inserted block, and list spacing, escapes, footnotes, and unrelated layout settings remain unchanged.
- FMT-28.AC7: Standalone render: After saving, close the app and run plain quarto render paper.qmd in the project; the resulting PDF is visually identical to the app's Typst PDF for the same fixture, with the same page count, text positions, and fonts.
- FMT-28.AC8: RStudio baseline — reconstructed from docs/source, not measured: RStudio takes 4 steps: (1) insert a raw Typst block before the content, (2) type #set page(flipped: true), (3) insert another raw Typst block after the content, and (4) type #set page(flipped: false). In this editor, select the content and choose Landscape section. The editor completes the same task in the editing surface or an inline panel, without a modal dialog.

#### FMT-29 — Page breaks and section breaks

- Priority: P1
- Dependencies: CORE-01, CORE-10, FMT-14, FMT-24, FMT-25
- Diff risk: MED
- Description: Insert page breaks and section breaks that change layout settings for a bounded section.

- FMT-29.AC1: Choosing Insert page break writes the standard shortcode {{< pagebreak >}}, and the following content starts on a new page.
- FMT-29.AC2: Choosing Insert section break wraps the selected content in a fenced div with class .layout-section and attributes for numbering, column count, and header selection; the filter applies those settings only within that section and restores previous settings afterward.
- FMT-29.AC3: A section configured for two columns renders two columns, while content after the section returns to the document's default column count.
- FMT-29.AC4: Deleting a section break unwraps that section without deleting its text; one undo restores the section.
- FMT-29.AC5: RTL: In Hebrew and Arabic documents, section-break markers mirror their labels to the right Start edge. Each section can retain RTL direction and logical Start and End alignment, and Inside and Outside margins remain tied to the document binding across section boundaries.
- FMT-29.AC6: Round trip: Open and save an unmodified fixture containing this feature, including existing layout wrappers and YAML comments; the saved file is byte-identical. Then change one section from two columns to one column; only the touched lines change, plus the minimal blank separators required for a newly inserted block, and list spacing, escapes, footnotes, and unrelated layout settings remain unchanged.
- FMT-29.AC7: Standalone render: After saving, close the app and run plain quarto render paper.qmd in the project; the resulting PDF is visually identical to the app's Typst PDF for the same fixture, with the same page count, text positions, and fonts.
- FMT-29.AC8: RStudio baseline — reconstructed from docs/source, not measured: RStudio takes 1 manual typing step for the 15-character {{< pagebreak >}} shortcode, which Insert Anything does not list; a layout section requires 3 further steps: write raw Typst before the section, apply the layout setting, and write raw Typst after the section to restore it. In this editor, insert either break from the insert menu. The editor completes the same task in the editing surface or an inline panel, without a modal dialog.

### M6 (7 items completed)

#### CIT-06 — Live CSL citation preview

- Priority: P0
- Dependencies: CORE-02, LIB-07, LIB-08, CORE-10
- Diff risk: LOW
- Partial work earlier in: M2b
- Description: Render citations in the visual editor using the document's chosen citation style.

- CIT-06.AC1: With Chicago author-date and a fixture by Jane Smith published in 2020, [@smith2020, p. 12] displays (Smith 2020, 12); switching to IEEE displays a numeric citation such as [1].
- CIT-06.AC2: Inserting a citation or editing a locator updates the displayed citation within 300 ms on a document with 200 citations, and the last keystroke wins if an older computation finishes later.
- CIT-06.AC3: In a numeric or footnote style, inserting a new source before existing citations recalculates all affected citations so numbering and repeated-citation forms match the whole document context.
- CIT-06.AC4: Saving after any preview refresh leaves the .qmd file byte-identical; the citation markup remains [@smith2020, p. 12].
- CIT-06.AC5: Editing a library record's publication year updates every displayed citation of that record without changing the .qmd file.
- CIT-06.AC6: For a fixture corpus, displayed citations match Pandoc citeproc output in text content for the same CSL file and locale, ignoring whitespace-only differences.
- CIT-06.AC7: RTL: A Hebrew sentence containing [@smith2020, p. 12]. displays the citation as (Smith 2020, 12) with the final sentence punctuation at the visual left end of the sentence. Hebrew and Arabic author names render with their locators after the name or year in RTL order, including repeated citations, and previewing changes no source bytes.
- CIT-06.AC8: RStudio comparison: Immediately after inserting a citation and after each locator change, the formatted citation appears in the document within 300 ms with 0 hover actions; RStudio displays citation source and requires hovering to see the formatted preview.
- CIT-06.AC9: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, perform the feature's main citation action. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- CIT-06.AC10: RTL: In a Hebrew or Arabic document, the live preview isolates English citation-related text and punctuation so that an English sentence followed by a citation keeps its punctuation in the same position as the Typst PDF.

#### CIT-08 — Unified reference and cross-reference picker

- Priority: P0
- Dependencies: CIT-01, CORE-10, CORE-01
- Diff risk: LOW
- Description: Show bibliographic references and document cross-reference labels together in one @ picker while preserving their distinct types.

- CIT-08.AC1: Typing @ at the start of a word opens one dropdown with labeled groups for library references and document cross-references to figures, tables, equations, and sections; typing map filters both groups by title, caption, author, or label.
- CIT-08.AC2: Typing @fig- shows figure labels defined in the document, including #| label: fig-map, {#fig-flow}, and a numbered image with {#fig-photo}; selecting fig-map inserts @fig-map.
- CIT-08.AC3: Reserved Quarto cross-reference prefixes, including sec, fig, tbl, eq, and lst, and custom prefixes declared in project metadata are classified as cross-references and do not require entries in the generated bibliography.
- CIT-08.AC4: A library entry and a figure can coexist in one document; [@smith2020] and @sec-methods each retain their own visual behavior. Selecting a cross-reference inside [@ inserts only that cross-reference and does not add it to the library or generated bibliography.
- CIT-08.AC5: A library entry and a figure can coexist in one document; [@smith2020] and @sec-methods each retain their own visual behavior.
- CIT-08.AC6: Deleted or renamed targets show an inline missing-reference marker, and neither opening nor previewing rewrites the reference.
- CIT-08.AC7: RTL: In an Arabic paragraph, typing @ opens the unified picker anchored at the caret's right side. Hebrew and Arabic figure captions such as خريطة المنطقة and מפת האזור match searches; selecting a Hebrew figure inserts its unchanged @fig- identifier as an isolated LTR source token.
- CIT-08.AC8: RStudio comparison: Typing @ and map lists both matching references and matching figure, table, equation, or section cross-references in one picker. In a fixture whose only match for ma is fig-map, inserting @fig-map by typing @ma and pressing Enter takes at most 4 keystrokes, with 0 modal dialogs. RStudio: about 5 keystrokes, @ map Enter (reconstructed from docs/source, not measured).
- CIT-08.AC9: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, perform the feature's main citation action. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### CIT-02 — Narrative citations, name in sentence, and author suppression

- Priority: P0
- Dependencies: CIT-01, CIT-08, CIT-03, CORE-10, CORE-01
- Diff risk: LOW
- Description: Insert narrative citations with @ and switch inline between narrative, parenthetical, and suppressed-author forms.

- CIT-02.AC1: Typing @smi at the beginning of a paragraph or after whitespace shows the same library dropdown; Tab inserts a narrative citation saved as @smith2020.
- CIT-02.AC2: The editor uses Pandoc citeproc for citation previews and output; in Chicago author-date, @smith2020 renders as Smith (2020), and [@smith2020] renders as (Smith 2020).
- CIT-02.AC3: Typing user@example.com does not open the citation dropdown, and typing [@ opens only the parenthetical flow.
- CIT-02.AC4: After a narrative citation, typing [p. 12] saves @smith2020 [p. 12] and updates the preview with the locator.
- CIT-02.AC5: Typing [-@, selecting Smith, and typing ] saves [-@smith2020]. In [@knuth1984; @smith2020], the inline action Hide author on the second source produces [@knuth1984; -@smith2020]; applying it again restores the original, and with Chicago author-date [-@smith2020] previews as (2020).
- CIT-02.AC6: Selecting [@smith2020, p. 12] and choosing the inline action Name in sentence saves @smith2020 [p. 12]; choosing the reverse action restores [@smith2020, p. 12]. Grouped citations offer only parenthetical editing, and narrative citations do not offer Hide author. After a narrative citation, typing [p. 12] saves @smith2020 [p. 12].
- CIT-02.AC7: RTL: Typing @ after a Hebrew or Arabic word and a space opens the picker; selecting a source inserts an isolated narrative citation. In אמר [@said1978, p. 45] עוד, choosing Name in sentence changes only the citation, and Hide author on the original citation preserves the surrounding sentence and displays suppress-author text in the correct order.
- CIT-02.AC8: RStudio comparison: With [@said1978, p. 45] selected, pressing Enter opens its inline editor and selecting Name in sentence converts it to @said1978 [p. 45] in at most 3 actions, with 0 modal dialogs. RStudio: about 13 keystrokes to edit the citation source manually (reconstructed from docs/source, not measured).
- CIT-02.AC9: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, perform the feature's main citation action. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### CIT-05 — Multi-citation grouping and ordering

- Priority: P0
- Dependencies: CIT-03, CORE-10, CORE-01
- Diff risk: MED
- Description: Build and rearrange groups of citations inside one pair of brackets.

- CIT-05.AC1: After selecting Smith in [@, typing ; opens the source search again; selecting Jones and typing ] saves [@smith2020; @jones2021].
- CIT-05.AC2: Each source in a group accepts its own prefix, locator, and suppress-author state; the fixture [see @knuth1984, pp. 33-35; also -@wickham2015, chap. 1] round-trips unchanged.
- CIT-05.AC3: Inline actions move a selected source left or right within its group, and adding Jones to an existing [@smith2020] appends ; @jones2021 before the closing bracket.
- CIT-05.AC4: Removing one source from a three-source group leaves the other two in their original order; removing the last source removes the citation.
- CIT-05.AC5: The preview of the whole group updates after every addition, removal, or reorder, following the sorting rules of the chosen CSL style.
- CIT-05.AC6: Combining two adjacent existing citations, [@smith2020] and [@jones2021], saves [@smith2020; @jones2021] and changes no other text in the document.
- CIT-05.AC7: RTL: In [@smith2020; @said1978] inside an Arabic paragraph, the group is one isolated citation. Inline controls are labeled Move earlier and Move later and change logical source order independently of visual direction; moving the second source earlier saves [@said1978; @smith2020], and Shift-selecting across the group selects the entire citation.
- CIT-05.AC8: RStudio comparison: Inserting [@said1978; @smith2020] takes at most 14 keystrokes, with 0 modal dialogs: press Shift+Cmd/Ctrl+F8, type said, Enter, type ;, type smith, Enter, and Enter to finish. RStudio: 17 keystrokes (reconstructed from docs/source, not measured).
- CIT-05.AC9: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, perform the feature's main citation action. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- CIT-05.AC10: A grouped citation [@smith2020; -@said1978, p. 45] is processed by Pandoc citeproc in the editor and in the Typst PDF, producing the same citation text in both.

#### CIT-09 — Inline editing of existing citations

- Priority: P0
- Dependencies: CIT-03, CIT-05, CIT-06, CORE-10, CORE-01
- Diff risk: LOW
- Description: Edit or remove an existing citation through a small non-modal editor attached to it.

- CIT-09.AC1: Clicking a rendered citation opens an inline editor showing the source title, author, year, locator, prefix, suffix, and author-suppression state, without showing its citekey.
- CIT-09.AC2: Changing the locator from p. 12 to p. 14 in [@smith2020,p. 12] changes only the locator and preserves the original missing space after the comma.
- CIT-09.AC3: Replacing the source in one item of a group retains that item's locator and all other items.
- CIT-09.AC4: Enter or clicking back into the document commits valid changes; Escape cancels uncommitted changes; the document itself remains navigable without a modal window.
- CIT-09.AC5: Opening and closing the inline editor without changes leaves the file byte-identical.
- CIT-09.AC6: Deleting a citation with Backspace or the Remove action removes only that citation, and one undo restores it.
- CIT-09.AC7: RTL: Clicking a citation in a Hebrew or Arabic paragraph opens the inline editor next to that citation without shifting focus into a modal. Hebrew and Arabic locator fields detect direction automatically, and Left, Right, Shift+Left, and Shift+Right behave as in CORE-10; changing only the locator preserves the rest of the paragraph.
- CIT-09.AC8: RStudio comparison: Changing [@said1978, p. 45] to page 46 and seeing the formatted result takes at most 3 actions, with 0 modal dialogs: clicking the citation opens its inline editor with the locator value 45 selected, and typing 4 and 6 replaces it while immediately showing (Said 1978, 46). RStudio: 4 actions to see the formatted result, consisting of 1 caret-placement action, 2 keystrokes, and 1 hover for the formatted preview (reconstructed from docs/source, not measured).
- CIT-09.AC9: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, perform the feature's main citation action. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- CIT-09.AC10: Editing an existing citation's locator updates its inline preview through Pandoc citeproc; after saving, a standalone quarto render produces the same updated citation.

#### CIT-10 — Unresolved citation indicators

- Priority: P0
- Dependencies: CIT-06, CORE-10, CORE-01
- Diff risk: LOW
- Partial work earlier in: M2b
- Description: Mark citations that cannot be resolved to a library record or project bibliography.

- CIT-10.AC1: A document containing [@unknown2001] with no matching entry displays a distinct missing-citation marker with an inline action to choose a replacement source.
- CIT-10.AC2: The marker does not display the raw citekey as its primary label; the raw source remains viewable in source mode.
- CIT-10.AC3: Importing a matching record or restoring a deleted record clears the marker without reopening the document.
- CIT-10.AC4: Rendered preview continues to display other valid citations in the same group.
- CIT-10.AC5: Saving an otherwise unmodified document retains every unresolved citation exactly as written.
- CIT-10.AC6: RTL: An unresolved citation at the beginning, middle, or end of a Hebrew or Arabic sentence displays an isolated marker that does not move adjacent punctuation. Its replacement picker is anchored to the marker and follows the sentence direction; replacing it changes only that citation.
- CIT-10.AC7: RStudio comparison: Opening a document containing one unresolved citation displays one editor warning after 0 user actions, with 0 modal dialogs and without rendering. RStudio: 1 render or preview action is required to discover the missing citation, because its editor shows no warning (reconstructed from docs/source, not measured).
- CIT-10.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, perform the feature's main citation action. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- CIT-10.AC9: Opening a document containing [@nosuchkey] immediately shows an editor warning identifying the missing citation. Rendering that document alongside valid citations through Pandoc citeproc completes successfully, produces a PDF with a visible unresolved-citation marker such as (nosuchkey?), and shows the warning in the diagnostics panel; it does not stop the render outright.

#### CIT-12 — Recent citations and ibid

- Priority: P1
- Dependencies: CIT-01, CORE-10, CORE-01
- Diff risk: LOW
- Description: Rank recently cited references first and let the user repeat the last cited work inline.

- CIT-12.AC1: With no search query, opening [@ lists references cited in the current session before other references, ordered from most recently cited to least recently cited, without duplicate entries.
- CIT-12.AC2: Typing said in a library containing Said 1978, Smith 2020, and Jones 2021 ranks matching recently cited entries first while still showing other matching sources.
- CIT-12.AC3: Typing [@ibid after citing Said 1978 offers Said 1978 as the first result; selecting it inserts the normal citation [@said1978], and the chosen citation style determines whether the rendered text uses ibid.
- CIT-12.AC4: Typing [@ibid in a document with no previous citation shows an inline empty state and does not insert a citation named ibid.
- CIT-12.AC5: Merged or deleted references are omitted from recent suggestions or resolved to the surviving record; recency tracking writes nothing to the .qmd file.
- CIT-12.AC6: RTL: Recent and ibid suggestions in Hebrew and Arabic paragraphs show isolated bilingual author and title text and use the same caret anchoring as CIT-01. Selecting the Arabic or Hebrew most recent work inserts its unchanged citation and leaves surrounding RTL text intact.
- CIT-12.AC7: RStudio comparison: After citing Said 1978, pressing Shift+Cmd/Ctrl+F8, Enter to select the most recently cited source, and Enter to finish inserts [@said1978] again in at most 3 keystrokes, with 0 modal dialogs. RStudio: 7 keystrokes to reinsert the citation (reconstructed from docs/source, not measured).
- CIT-12.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, perform the feature's main citation action. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- CIT-12.AC9: Selecting ibid inserts a normal Pandoc citation to the previous source; Pandoc citeproc and the chosen CSL style determine whether the rendered citation displays ibid.

### M7 (11 items completed)

#### PDF-03 — Render progress and cancellation

- Priority: P1
- Dependencies: PDF-02, CORE-10
- Diff risk: LOW
- Description: Show render progress and allow cancellation without damaging the last successful PDF.

- PDF-03.AC1: Starting a render shows a running state and streams stdout and stderr into a collapsible log.
- PDF-03.AC2: Cancel terminates the render and its child processes within 2 seconds on the supported desktop platforms.
- PDF-03.AC3: The previous successful PDF is retained in the app's preview cache; after a canceled or failed render, the pane continues to show that cached PDF and marks it as an earlier version.
- PDF-03.AC4: Starting another render for the same document while one is running does not launch two concurrent writers to the same output.
- PDF-03.AC5: Editing the document during a render marks the completed result as outdated if the rendered snapshot differs from the current document.
- PDF-03.AC6: RTL: Canceling a render of an Arabic document retains the previous PDF, and starting a new render reapplies the same direction filter and font fallbacks; the completed PDF is equivalent to a render that was never interrupted.

#### PDF-04 — Render errors mapped to source

- Priority: P0
- Dependencies: PDF-02, CORE-04, CORE-10
- Diff risk: LOW
- Description: Display rendering errors and warnings with links to the relevant .qmd content.

- PDF-04.AC1: Rendering a document with malformed YAML shows the Quarto error and a link to the reported line in the .qmd file.
- PDF-04.AC2: Rendering invalid raw Typst, such as a ```{=typst} block containing #unknown-function(), shows the Typst diagnostic and links to that raw block in the .qmd file.
- PDF-04.AC3: An unresolved citation warning identifies the affected citation by its displayed source information and location and links to it.
- PDF-04.AC4: Clicking a diagnostic moves the cursor to the corresponding location in visual or source mode; when exact mapping is unavailable, the diagnostic shows the original file and log message and states that the location is approximate.
- PDF-04.AC5: Diagnostics for code execution errors include the failing cell and distinguish execution errors from Typst compilation errors.
- PDF-04.AC6: Diagnostic retention uses command-line options or temporary overrides; it does not add keep-typ to the document, and user-owned .typ files are not deleted during cleanup.
- PDF-04.AC7: RTL: Given the line שָׁלוֹם Smith محمد #bad, a diagnostic at the Latin or Arabic token opens the source at that token's logical offset. Diagnostic excerpts display mixed text with isolated directional runs while retaining the original log text for copying.

#### PDF-05 — Integrated PDF preview pane

- Priority: P0
- Dependencies: PDF-02, CORE-10
- Diff risk: LOW
- Partial work earlier in: M2b
- Description: Show the rendered PDF beside the editor with navigation and refresh controls.

- PDF-05.AC1: After a successful render, the PDF appears in a side pane without opening an external application.
- PDF-05.AC2: The pane supports next and previous page, direct page-number entry, zoom in and out, fit width, and scrolling.
- PDF-05.AC3: Rerendering reloads the PDF, including on Windows where open files may be locked, and retains the current page when that page still exists.
- PDF-05.AC4: If the document changes after rendering, the pane shows an outdated indicator and a refresh button; refreshing renders through Typst.
- PDF-05.AC5: Opening, closing, or resizing the pane does not change the document or mark it as modified.
- PDF-05.AC6: RTL: The PDF preview displays Hebrew and Arabic pages as rendered, and refreshing retains the current page. Selecting and copying a Hebrew or Arabic phrase from the PDF returns logical Unicode text for the fixture; preview controls remain usable without changing document direction.

#### PDF-06 — Typst template selection

- Priority: P0
- Dependencies: CORE-06, PDF-02, CORE-10, CORE-01
- Diff risk: MED
- Description: Choose the default Quarto Typst layout or an installed Typst-based template.

- PDF-06.AC1: The template picker lists the default Typst format and locally installed format extensions whose names end in -typst, and works offline.
- PDF-06.AC2: Selecting an installed extension research-typst updates the document's format to research-typst while preserving title, author, bibliography, and unrelated format options.
- PDF-06.AC3: Rendering a document that uses research-typst runs quarto render <file> --to research-typst; rendering a document using the default template runs quarto render <file> --to typst.
- PDF-06.AC4: Switching templates shows any existing template-specific options that may no longer apply and retains them unless the user chooses to remove them.
- PDF-06.AC5: Installing a template from a local folder copies it into the project's _extensions directory only after showing its contents; remote templates are not downloaded without user action.
- PDF-06.AC6: Undoing a template change restores the original front matter exactly.
- PDF-06.AC7: RTL: Before applying a custom Typst template to a Hebrew or Arabic document, the picker checks a test rendering or reports that compatibility is unverified; if the template overrides document direction or removes Hebrew or Arabic font fallbacks, it shows a warning and lets the user cancel. The template dropdown displays Hebrew and Arabic template names with isolated direction.
- PDF-06.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, select a different Typst template. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- PDF-06.AC9: Selecting a custom Typst template research-typst preserves effective Pandoc citeproc processing; if the selected format would otherwise use native Typst citations, the editor sets format.research-typst.citeproc: true as part of the same undoable change.

#### PDF-07 — Enforce Pandoc citeproc for Typst

- Priority: P0
- Dependencies: PDF-02, LIB-07, CIT-06, CORE-10, CORE-01
- Diff risk: MED
- Partial work earlier in: M2b
- Description: Ensure Typst documents use Pandoc citeproc with the project's CSL-JSON bibliography; native Typst citations remain deferred until upstream support for CSL-JSON ships.

- PDF-07.AC1: Before rendering, the app resolves document, project, and format-level citation settings; a document using the project CSL-JSON file and effective citeproc: true renders without a compatibility warning.
- PDF-07.AC3: The warning offers an explicit action to save citeproc as the document setting, which adds only format.<active Typst format>.citeproc: true and can be undone. Saving this setting makes subsequent standalone renders use citeproc.
- PDF-07.AC5: A new document with format.typst.citeproc: true renders citations through Pandoc citeproc, and the preview identifies Pandoc citeproc as the processor for the next Typst render.
- PDF-07.AC6: RTL: For a CSL-JSON fixture containing Hebrew, Arabic, and Latin authors, the compatibility check verifies the effective citation processor and reports missing glyphs or unresolved citations. With citeproc, rendered citations and bibliography entries preserve the order of author, year, title, and locator in both Hebrew and Arabic documents.
- PDF-07.AC7: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, explicitly change the citation processor. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- PDF-07.AC8: A missing citation key is reported as a warning and does not block rendering. With citeproc: true, the generated Typst PDF contains the remaining valid citations and a visible marker for the missing citation.
- PDF-07.AC9: If an existing document with citations does not enable citeproc, the app shows a non-blocking warning and renders using a temporary override that enables Pandoc citeproc, leaving the saved .qmd unchanged.
- PDF-07.AC10: The app does not offer native Typst citations as a selectable mode in v1; native Typst processing is deferred until upstream Typst supports CSL-JSON.

#### PDF-09 — Typst page and font settings

- Priority: P0
- Dependencies: CORE-06, PDF-05, CORE-10, CORE-01
- Diff risk: MED
- Description: Edit common Typst layout settings without requiring manual YAML changes.

- PDF-09.AC1: Changing paper size to A4 writes papersize: a4 under format.typst for the default Typst format, preserving other settings.
- PDF-09.AC2: The controls support margins, font size, main font, line spacing, and table of contents, and display effective project defaults when the document does not override them.
- PDF-09.AC3: Selecting a main font lists installed fonts and saves the exact selected family name as mainfont.
- PDF-09.AC4: Changing one setting modifies only that setting and any minimal parent structure required to hold it.
- PDF-09.AC5: Resetting a setting removes that document-level override and restores the inherited or default value.
- PDF-09.AC6: For a custom Typst format such as research-typst, settings are written under that active format key.
- PDF-09.AC7: RTL: Changing the main font keeps Hebrew and Arabic fallback fonts after the selected font unless the user explicitly replaces those fallbacks. Resetting the main font restores the default font stack; font dropdowns display Hebrew and Arabic font names with isolated direction.
- PDF-09.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, change one page-layout setting. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### PDF-10 — Default R execution and per-document toggle

- Priority: P0
- Dependencies: PDF-02, CORE-10
- Diff risk: LOW
- Partial work earlier in: M2b
- Description: Run R chunks by default in live preview and provide a per-document toggle to disable execution.

- PDF-10.AC6: RTL: The execution prompt displays פרק.qmd and فصل.qmd as isolated filenames. Rendering without execution and rendering with trusted execution both preserve the same RTL direction, fonts, and Arabic shaping for non-generated prose.
- PDF-10.AC7: If an existing document specifies execute: enabled: false in its YAML and the user has not changed the app toggle, the preview respects that existing setting. If the user explicitly changes the app toggle, the app-side choice controls the preview and the existing YAML remains unchanged.
- PDF-10.AC8: Fidelity: Opening and saving an unmodified document yields byte-identical output. Changing the execution toggle changes no .qmd lines and preserves list spacing, escapes, inline footnotes, and all other source text.
- PDF-10.AC9: Opening the live preview for a document created in the app executes its {r} code chunks by default, without an execution prompt. Files opened from outside the app follow CORE-11 before any chunk runs.
- PDF-10.AC10: Each document has an Execute code toggle in the preview toolbar. Turning it off refreshes that document's preview with quarto render <file> --to typst --no-execute, runs none of its chunks, and displays that code execution is off.
- PDF-10.AC11: The toggle is stored in app-side state keyed by the document's canonical path, not in the document YAML. Reopening the document retains the saved preference, subject to CORE-11 for outside files; changing it for one document does not affect another document.
- PDF-10.AC12: Turning execution on again refreshes the preview and runs the document's R chunks. Canceling a running render does not change the toggle.
- PDF-10.AC13: The execution toggle lives only in app-side state. Toggling it off and on writes nothing to the .qmd file; a standalone quarto render therefore uses the document's own YAML settings, while the app preview uses the app-side toggle.

#### PDF-12 — Live preview of executed R chunks

- Priority: P0
- Dependencies: PDF-02, PDF-05, PDF-10
- Diff risk: LOW
- Partial work earlier in: M2b
- Description: Show R chunk execution progress and errors, allow cancellation, and display generated figures and tables in the live preview.

- PDF-12.AC1: When an R chunk is executing, the live preview shows a visible Running state identifying the chunk by its label or position; after successful completion, the state changes to completed and the preview updates.
- PDF-12.AC2: An R chunk that calls stop("test failure") shows an error state linked to that chunk, with the error message and captured output; the previous successful preview remains available or the current preview clearly identifies the failed chunk.
- PDF-12.AC3: Canceling a chunk that runs Sys.sleep(120) terminates the associated render and R processes within 2 seconds, displays a Canceled state, and leaves the editor responsive; a subsequent refresh can run the document again.
- PDF-12.AC4: An R chunk that generates a plot and another that generates a table display both the figure and the table in the live preview. Editing the chunk and refreshing the preview replaces the earlier output with the new figure or table.
- PDF-12.AC5: Changing an R chunk starts a debounced preview refresh when execution is enabled; starting a newer refresh does not allow an older result to overwrite the newer one.
- PDF-12.AC6: RTL: Running, error, and cancellation states are readable in Hebrew and Arabic documents, with Hebrew and Arabic chunk labels displayed in their own direction; generated figures and captions follow PDF-11, and cancellation preserves the document source.
- PDF-12.AC7: Fidelity: Opening and saving an unmodified document yields byte-identical output. Executing, failing, or canceling chunks changes no .qmd lines; editing one chunk changes only that chunk's edited lines and preserves list spacing, escapes, and footnotes.

#### FMT-15 — Page Setup panel

- Priority: P0
- Dependencies: CORE-01, CORE-10, FMT-14, CORE-06, PDF-09
- Diff risk: MED
- Description: Provide a Page Setup panel, reusing the existing PDF-09 settings controls, that writes standard Quarto YAML for document layout.

- FMT-15.AC1: The Page Setup panel exposes papersize, margin, linestretch, columns, page-numbering, number-sections, mainfont, and fontsize, displaying both document values and inherited values from the project or template.
- FMT-15.AC2: Selecting A4, 2 columns, numbered sections, Liberation Serif, and 12 pt writes papersize: a4, columns: 2, number-sections: true, mainfont: Liberation Serif, and fontsize: 12pt under the active Typst format or at the location where each setting already exists; the rendered PDF uses those settings.
- FMT-15.AC3: Margins are handled by FMT-16, line spacing by FMT-17, and page numbering by FMT-24 within the same panel. Resetting a control removes only that control's document-level override.
- FMT-15.AC4: Widow/orphan control remains visible but disabled, with the one-line reason: Quarto and Typst do not provide a widow/orphan control.
- FMT-15.AC5: No Page Setup control inserts raw Typst into the document body.
- FMT-15.AC6: RTL: In Hebrew and Arabic UI modes, the Page Setup panel mirrors. Its alignment preview labels use Start and End, which are the right and left sides of an RTL page, and its margin controls are labeled Inside and Outside, with Inside on the right of the first RTL page.
- FMT-15.AC7: Round trip: Open and save an unmodified fixture containing this feature, including existing layout wrappers and YAML comments; the saved file is byte-identical. Then change the paper size from A4 to US Letter; only the touched lines change, plus the minimal blank separators required for a newly inserted block, and list spacing, escapes, footnotes, and unrelated layout settings remain unchanged.
- FMT-15.AC8: Standalone render: After saving, close the app and run plain quarto render paper.qmd in the project; the resulting PDF is visually identical to the app's Typst PDF for the same fixture, with the same page count, text positions, and fonts.
- FMT-15.AC9: RStudio baseline — reconstructed from docs/source, not measured: RStudio takes 6 steps: (1) open the YAML block and then (2–6) type papersize, columns, number-sections, mainfont, and fontsize separately. In this editor, the user opens one panel and selects values without knowing YAML key names; widow/orphan control is also unavailable in RStudio. The editor completes the same task in the editing surface or an inline panel, without a modal dialog.

#### FMT-26 — Fonts by document role

- Priority: P1
- Dependencies: CORE-01, CORE-10, FMT-14, CORE-06, PDF-11, PDF-09
- Diff risk: MED
- Description: Choose font families and sizes for body text, headings, footnotes, captions, code, and mathematics.

- FMT-26.AC1: Changing the body font and size writes mainfont and fontsize; changing code and mathematics fonts writes codefont and mathfont.
- FMT-26.AC2: Setting heading fonts writes the project's brand.yml settings referenced from YAML, and setting footnote and caption fonts stores role settings in the layout extension configuration. The rendered PDF embeds the selected fonts for each role.
- FMT-26.AC3: Changing only the footnote font does not change body, heading, caption, code, or math fonts; footnote defaults remain consistent with the existing template until changed.
- FMT-26.AC4: If a selected font is unavailable, the panel warns which role is affected and uses the configured fallback without deleting the saved choice.
- FMT-26.AC5: RTL: Each role provides Hebrew and Arabic fallback fonts, including bundled Noto Naskh Arabic, and changing the main Latin font preserves those fallbacks unless explicitly changed. The role panel mirrors in Hebrew and Arabic UI modes; its preview uses Start and End according to each script and fits within the document's Inside and Outside margins.
- FMT-26.AC6: Round trip: Open and save an unmodified fixture containing this feature, including existing layout wrappers and YAML comments; the saved file is byte-identical. Then change the body font size from 12 pt to 11 pt; only the touched lines change, plus the minimal blank separators required for a newly inserted block, and list spacing, escapes, footnotes, and unrelated layout settings remain unchanged.
- FMT-26.AC7: Standalone render: After saving, close the app and run plain quarto render paper.qmd in the project; the resulting PDF is visually identical to the app's Typst PDF for the same fixture, with the same page count, text positions, and fonts.
- FMT-26.AC8: RStudio baseline — reconstructed from docs/source, not measured: RStudio takes 5 steps for document metadata: (1) open YAML and then type (2) mainfont, (3) fontsize, (4) codefont, and (5) mathfont; footnotes and captions add 2 further steps to write raw Typst show rules. In this editor, select each role's font and size from the same panel. The editor completes the same task in the editing surface or an inline panel, without a modal dialog.

#### FMT-27 — University and journal layout templates

- Priority: P1
- Dependencies: CORE-01, CORE-10, FMT-14, CORE-06, PDF-06, PDF-07
- Diff risk: MED
- Description: Apply university and journal templates through Quarto format extensions or metadata files without changing document body text.

- FMT-27.AC1: Applying a university template as a Quarto format extension changes the document's format and installs the template's _extensions files; applying a journal template supplied as metadata changes only the relevant YAML or metadata-files entry.
- FMT-27.AC2: In both cases, the document body before and after applying the template is byte-identical, including named paragraph-style divs.
- FMT-27.AC3: The applied template retains the project layout extension and its filters entry, as well as Pandoc citeproc; the resulting PDF uses the template's layout together with the document's paragraph styles.
- FMT-27.AC4: An inline preview lists the YAML and extension changes before applying the template. Cancel leaves all files unchanged, and undo restores the previous YAML and extension state.
- FMT-27.AC5: RTL: The template picker mirrors in Hebrew and Arabic UI modes and displays Hebrew and Arabic template names correctly. Applying a template to a Hebrew or Arabic document preserves direction and logical Start and End alignment, and warns if the template declares physical left or right margins instead of Inside and Outside margins.
- FMT-27.AC6: Round trip: Open and save an unmodified fixture containing this feature, including existing layout wrappers and YAML comments; the saved file is byte-identical. Then switch an already configured document from one installed metadata template to another; only the touched lines change, plus the minimal blank separators required for a newly inserted block, and list spacing, escapes, footnotes, and unrelated layout settings remain unchanged.
- FMT-27.AC7: Standalone render: After saving, close the app and run plain quarto render paper.qmd in the project; the resulting PDF is visually identical to the app's Typst PDF for the same fixture, with the same page count, text positions, and fonts.
- FMT-27.AC8: RStudio baseline — reconstructed from docs/source, not measured: RStudio takes 3 steps: (1) copy the template extension or metadata file into the project, (2) edit YAML format or metadata-files, and (3) reconcile existing filters. In this editor, select a template and apply it. The editor completes the same task in the editing surface or an inline panel, without a modal dialog.

### M8 (9 items completed)

#### LIB-03 — Import and convert BibTeX

- Priority: P0
- Dependencies: LIB-01, LIB-05
- Diff risk: LOW
- Description: Convert BibTeX and BibLaTeX entries into records in the global canonical CSL-JSON library.

- LIB-03.AC1: Importing @article{abc, author={Jane Smith and John Doe}, title={Field Methods}, year={2020}, journal={Methods}, doi={10.1000/xyz}} stores a CSL-JSON article-journal record with two ordered authors and the corresponding title, issued date, container-title, and DOI fields.
- LIB-03.AC2: Books, book chapters, theses, reports, conference papers, and web pages map to the corresponding CSL types; corporate authors written as {World Bank} remain a single literal corporate author.
- LIB-03.AC3: LaTeX accents such as Fran\c{c}ois, defined @string macros, and entries using crossref are resolved or reported explicitly.
- LIB-03.AC4: Fields with no direct CSL-JSON equivalent are preserved in custom metadata or listed in a per-entry conversion report; no field is dropped silently.
- LIB-03.AC5: After import, bibliographic reads come from the global CSL-JSON library rather than the original BibTeX file; a malformed entry is reported with its line while other valid entries import.
- LIB-03.AC6: RTL: Converting a BibTeX entry with author={כהן, דנה and {جامعة القاهرة}} and title={מחקר על Middle East} stores two authors in their original order and preserves the title's logical text as CSL-JSON. The conversion report shows rejected Hebrew or Arabic entries with correctly isolated text.
- LIB-03.AC7: RTL: Converting a BibTeX entry with Hebrew and Arabic authors into the global CSL-JSON library preserves both authors in their original order and preserves the title's logical Unicode text.

#### LIB-12 — Browse, create, and edit library references

- Priority: P0
- Dependencies: LIB-01, LIB-05, LIB-07, CORE-10
- Diff risk: LOW
- Description: Manage individual references in a library panel and update the derived CSL-JSON bibliography after edits.

- LIB-12.AC1: The library panel lists references by author, year, and title, and searches titles, authors, years, keywords, and DOI.
- LIB-12.AC2: Creating a book with title Oral Histories, author Cohen, Dana, and year 2019 stores a valid CSL-JSON book record in the global library and generates a hidden key.
- LIB-12.AC3: Editing the title changes only the corresponding CSL-JSON title field; custom and unrelated fields remain unchanged.
- LIB-12.AC4: Deleting a reference shows how many open or known project documents cite it and requires confirmation; confirmed deletion does not remove citations from documents automatically.
- LIB-12.AC5: An optional advanced CSL-JSON view shows the stored record, validates edits, and rejects invalid CSL-JSON without losing the previous version.
- LIB-12.AC6: RTL: Library author, title, and notes fields use automatic direction with manual RTL/LTR display controls. Search ignores Hebrew niqqud, Arabic harakat, tatweel, and Latin case, and also finds Hebrew and Arabic records through the transliteration defined in LIB-05. Sorting by author or title groups scripts in the order Hebrew, Arabic, Latin, using Intl.Collator with he, ar, and en respectively, and breaks ties by stable internal record ID without changing stored data.
- LIB-12.AC7: Editing a cited reference refreshes the live citation preview through Pandoc citeproc and rewrites the project's CSL-JSON bibliography on the next save or render; the project's .qmd file and unrelated bibliography entries remain unchanged.

#### LIB-16 — Bibliographic completeness validation

- Priority: P0
- Dependencies: LIB-01
- Diff risk: LOW
- Description: Check required bibliographic fields for each CSL-JSON reference type on every library write and flag incomplete records without discarding them.

- LIB-16.AC1: Books require author or editor, title, issued year, and publisher. A book with only an editor and all other required fields passes; a book missing publisher is flagged for publisher.
- LIB-16.AC2: Article-journal records require author, title, container-title, issued year, and volume or page. A journal article with a volume and no page passes, as does one with a page and no volume; one with neither is flagged for volume or page.
- LIB-16.AC3: Chapter records require author, title, container-title, editor, issued year, and publisher. Removing editor from an otherwise complete chapter flags exactly editor.
- LIB-16.AC4: Thesis records require author, title, issued year, and publisher (the granting institution). Report records require author, title, issued year, and publisher. Webpage records require title and URL, and either author or publisher.
- LIB-16.AC5: Article-newspaper and article-magazine records require title, container-title, and issued year or accessed date. Other CSL types require at least title; for every supported type, the validator applies its documented field-to-CSL-variable mapping.
- LIB-16.AC6: Saving an incomplete record stores it and marks it incomplete in the library UI, showing each missing field inline beside that record. Null values, empty arrays, and whitespace-only strings count as missing. An import containing one complete and one incomplete record stores both; neither is silently dropped.
- LIB-16.AC7: RIS import test: importing a TY  - BOOK record with TI  - Oral Histories but no AU, PY, or PB stores one book record and flags author or editor, issued, and publisher.
- LIB-16.AC8: BibTeX import test: importing @article{x, author={Jane Smith}, title={Methods}, year={2020}} stores one article-journal record and flags container-title and volume or page.
- LIB-16.AC9: CSL-JSON import test: importing a chapter record missing editor stores the chapter and flags editor.
- LIB-16.AC10: Manual entry test: creating a thesis in the library panel without publisher stores it and flags publisher in the library UI.
- LIB-16.AC11: DOI lookup test: accepting a mocked DOI lookup that returns a report without an issued date stores the report and flags issued.
- LIB-16.AC12: Edit test: removing publisher from a complete stored book stores the edit and flags publisher; restoring publisher and saving clears the flag.
- LIB-16.AC13: RTL: A Hebrew book with author כהן, דנה, title היסטוריה שבעל פה, issued 2020, and publisher כתר passes validation, as does an Arabic article-journal with author محمود, علي, title دراسات, container-title مجلة البحوث, issued 2021, and volume 4. If their publishers or journal names are removed, the library shows the missing-field warning inline while displaying the Hebrew and Arabic values in RTL direction.
- LIB-16.AC14: RStudio comparison: Entering or importing an article-journal record that has a title but lacks author, container-title, issued year, and both volume and page produces inline warnings for all missing fields, with 0 modal dialogs. RStudio checks only that a title exists, and only when adding an external citation; this baseline is reconstructed from docs/source, not measured.

#### LIB-10 — Merge duplicate references without breaking citations

- Priority: P1
- Dependencies: LIB-01, LIB-05, LIB-09, LIB-07
- Diff risk: MED
- Description: Merge selected duplicate records, update derived CSL-JSON, and keep all existing citations resolving.

- LIB-10.AC1: Reviewing two duplicates shows a field-by-field comparison and lets the user choose values; the merged result is saved as a valid CSL-JSON record in the global library.
- LIB-10.AC2: After merging B into A, documents citing either original key still resolve to the merged record through a persistent alias; existing .qmd files remain byte-identical.
- LIB-10.AC3: New citations of the merged record use only the surviving key, and the merged duplicate no longer appears as a separate item in autocomplete.
- LIB-10.AC5: Undo restores both original records and removes the alias, provided neither record has been edited since the merge; otherwise the app warns before undoing.
- LIB-10.AC6: RTL: The merge comparison displays Hebrew and Arabic fields RTL and isolates mixed Latin text. Choosing an Arabic title from one record and a Hebrew author from another stores those exact values; aliases referenced from RTL documents continue to resolve.
- LIB-10.AC7: If one project cites both a surviving key and its alias, saving also installs a project-local Pandoc alias filter that runs before citeproc, and references it through a relative path; standalone rendering then produces one bibliography entry for the merged source. Other projects receive the updated bibliography on their next save or render.
- LIB-10.AC8: Deleting or otherwise losing a referenced library record does not prevent generation of the remaining cited-subset bibliography; the missing key is reported as a warning, and saving and rendering the document still succeed.
- LIB-10.AC9: Generated CSL-JSON contains the surviving record when the project cites its key. If the project cites an alias, saving writes that cited alias as a CSL-JSON entry with the surviving record's public metadata so plain quarto render resolves it without the app; the live preview resolves the same alias.

#### LIB-11 — Adopt an existing document's bibliography

- Priority: P0
- Dependencies: LIB-02, LIB-03, LIB-04, LIB-07, CORE-06, CORE-10, CORE-01
- Diff risk: HIGH
- Description: Import the bibliography of an existing Quarto document into the global CSL-JSON library and optionally switch the document to its project's generated CSL-JSON without changing its citations.

- LIB-11.AC1: Opening paper.qmd with bibliography: old.bib offers an optional import; declining leaves both files unchanged.
- LIB-11.AC2: Importing maps each legacy key to a global CSL-JSON record and retains that legacy key in the identity mapping, so [@legacy-key] still resolves without editing paper.qmd.
- LIB-11.AC3: If an imported entry duplicates an existing library record under a different key, the legacy key becomes an alias and the document remains unchanged.
- LIB-11.AC4: Switching the document to the generated CSL-JSON bibliography requires explicit confirmation and changes only the bibliography field to the .json path.
- LIB-11.AC5: The original external bibliography file is never modified or deleted by the import.
- LIB-11.AC6: Bibliography files declared in an enclosing _quarto.yml are detected and handled the same way.
- LIB-11.AC7: RTL: Adopting a legacy bibliography named مراجع.bib or ספרים.json displays its filename and Hebrew and Arabic entries correctly. Import preserves original citation keys, and declining the optional switch leaves the RTL document byte-identical.
- LIB-11.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, import the existing bibliography and explicitly switch the bibliography field. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- LIB-11.AC9: After an existing document is explicitly switched to the generated CSL-JSON bibliography, the editor enables format.typst.citeproc: true if citeproc is not already effective, and one undo restores the original YAML.

#### LIB-13 — Qualitative interview and archival sources

- Priority: P1
- Dependencies: LIB-01, LIB-12, CORE-10
- Diff risk: LOW
- Description: Store interviews, personal communications, and archival material as citeable library references.

- LIB-13.AC1: The user can create an interview record with participant pseudonym P07, interviewer, date, location, and notes; the record is stored in the global CSL-JSON library as type personal_communication with a documented mapping for each field.
- LIB-13.AC2: Archival records store the collection, repository, box, and folder in CSL-JSON archive, archive_location, and custom fields, and those values remain available when the record is reloaded.
- LIB-13.AC3: Searching P07 in citation autocomplete returns the interview, and selecting it inserts a normal citation without exposing a citekey.
- LIB-13.AC4: Interview notes marked as private remain in the local library and are excluded from generated bibliography files.
- LIB-13.AC5: A transcript locator such as transcript p. 4 can be entered through the normal in-flow locator field.
- LIB-13.AC6: RTL: Creating an Arabic interview with participant مشارك and a Hebrew archival source stores both as valid RIS and displays their fields RTL. Searching either name finds the record; private Hebrew or Arabic notes are excluded from CSL-JSON and portable exports.
- LIB-13.AC7: RTL: Creating Arabic and Hebrew interview records stores their original text in the global CSL-JSON library; private notes in either language are excluded from the project bibliography and portable exports.

#### LIB-15 — Add a reference from a DOI

- Priority: P1
- Dependencies: LIB-04, LIB-09, LIB-12, CIT-01, CIT-03, CORE-10, CORE-01
- Diff risk: LOW
- Description: Look up a DOI entered in the library or pasted into an inline citation, and store the resulting reference in the global CSL-JSON library.

- LIB-15.AC1: Entering 10.1000/xyz or https://doi.org/10.1000/xyz normalizes to the same DOI and sends a lookup request.
- LIB-15.AC2: A successful lookup shows the retrieved metadata and saves it as CSL-JSON in the global library only after the user adds it; duplicates follow the existing duplicate-detection flow.
- LIB-15.AC3: No metadata request is sent unless the user explicitly starts a lookup.
- LIB-15.AC4: Offline or not-found responses show an error, leave the library unchanged, and do not affect offline search or editing.
- LIB-15.AC5: The lookup can be started from the inline citation autocomplete when no local result matches, returning the saved reference to the same citation.
- LIB-15.AC6: After typing [@, pasting 10.1000/xyz or https://doi.org/10.1000/xyz starts a lookup and shows the result in the same inline picker; Enter stores the reference as CSL-JSON and selects it, after which the user can type 45 and press Enter to finish with a page locator, without a modal or citation-ID prompt.
- LIB-15.AC7: RTL: A DOI lookup returning Hebrew or Arabic metadata displays each field in its detected direction. Accepting it into a citation in an RTL paragraph returns focus to the same document line and keeps the picker anchored to that citation.
- LIB-15.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, insert a citation obtained by pasting a DOI. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### CIT-11 — Reference list placement and preview

- Priority: P0
- Dependencies: CIT-06, FMT-04, CORE-10, CORE-01
- Diff risk: MED
- Description: Insert and preview the document's reference list at a chosen location.

- CIT-11.AC1: The slash command "Reference list" inserts ### References followed by ::: {#refs} and ::: at the current block boundary.
- CIT-11.AC2: If the document already contains a {#refs} div, the command moves the cursor to it instead of inserting a duplicate.
- CIT-11.AC3: The visual editor previews the formatted reference list in the chosen CSL style and refreshes it when cited sources or library metadata change.
- CIT-11.AC4: A document without a reference-list block retains Quarto's default behavior of placing references at the end, and no block is inserted automatically.
- CIT-11.AC5: Preview content is not written back into the .qmd file.
- CIT-11.AC6: RTL: The reference-list preview displays Hebrew and Arabic entries RTL and English entries LTR, each isolated from neighboring entries. Inserting a reference list into an Arabic document uses the localized heading when available and writes only the new block; a manually set direction wrapper controls the whole list.
- CIT-11.AC7: RStudio comparison: On an empty line, typing /refs and pressing Enter inserts the References heading and {#refs} div and previews the formatted list, in at most 6 keystrokes, with 0 modal dialogs. RStudio: about 30 keystrokes to type the heading and div manually, with no formatted preview (reconstructed from docs/source, not measured).
- CIT-11.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, perform the feature's main citation action. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- CIT-11.AC9: The reference-list preview and the Typst PDF reference list are both generated by Pandoc citeproc from the project's CSL-JSON bibliography.
- CIT-11.AC10: RTL regression: In a Hebrew document, the reference-list preview displays the English entry Said, Edward W. ... as LTR, with its trailing period immediately after the final text on the right, while Hebrew and Arabic entries display RTL.

#### FMT-30 — Bibliography hanging indent and spacing

- Priority: P0
- Dependencies: CORE-01, CORE-10, FMT-14, CORE-06, CIT-11, LIB-07, PDF-07, PDF-11
- Diff risk: LOW
- Description: Configure the hanging indent and spacing of the rendered bibliography, extending the reference-list placement and preview provided by CIT-11. The document-level override for an individual document is stored under editor-layout in its front matter.

- FMT-30.AC1: Setting the bibliography hanging indent to 1.5 em stores that value in the project layout extension configuration and renders every bibliography entry with a 1.5 em hanging indent.
- FMT-30.AC3: Setting bibliography spacing to single changes only bibliography entries, and the CIT-11 live reference-list preview reflects the same indentation and spacing.
- FMT-30.AC4: Resetting the bibliography layout removes the custom settings and restores the default hanging indent; the generated bibliography data and citation keys remain unchanged.
- FMT-30.AC5: RTL: In a bibliography containing Hebrew, Arabic, and English entries, the first line of each entry starts at that entry's Start edge and subsequent lines are indented toward the End edge: Hebrew and Arabic entries start at the right, and English entries start at the left. The controls mirror in RTL UI, and the hanging indent remains consistent on facing pages with alternating Inside and Outside margins.
- FMT-30.AC6: Round trip: Open and save an unmodified fixture containing this feature, including existing layout wrappers and YAML comments; the saved file is byte-identical. Then change the document-level bibliography hanging-indent override from 1.5 em to 2 em; only the touched lines change, plus the minimal blank separators required for a newly inserted block, and list spacing, escapes, footnotes, and unrelated layout settings remain unchanged.
- FMT-30.AC7: Standalone render: After saving, close the app and run plain quarto render paper.qmd in the project; the resulting PDF is visually identical to the app's Typst PDF for the same fixture, with the same page count, text positions, and fonts.
- FMT-30.AC8: RStudio baseline — reconstructed from docs/source, not measured: RStudio takes 3 steps: (1) open the YAML block, (2) add a Typst include, and (3) type a raw Typst show rule for the hanging indent. In this editor, enter the bibliography indent in the layout panel. The editor completes the same task in the editing surface or an inline panel, without a modal dialog.
- FMT-30.AC9: The FMT-14 project extension ships a Lua filter that, for Typst output only, (1) inserts `#set par(hanging-indent: <value>, first-line-indent: 0em)` as the first block inside an existing `#refs` div, or (2) when no `#refs` div exists but the document contains citations, appends an empty `#refs` div holding that rule at the end of the document, which Pandoc citeproc then fills (filters run before citeproc, so they never see the auto-generated bibliography). Reference implementation: evidence/citeproc-hanging-indent/hang2.lua. Test with `citeproc: true` and a 1.5 em setting: fixture t4 (no explicit `#refs`, auto-appended bibliography) and fixture t5 (explicit `::: {#refs}`, CIT-11) each produce a .typ whose refs block begins with that rule, and each PDF shows every entry's second and later lines indented 1.5 em (pg4-1.png for t4).
- FMT-30.AC10: Regression: the generated .typ file contains no `#show bibliography` rule for hanging indent, and the filter is a no-op for non-Typst formats. With the filter disabled, the same fixture renders with no hanging indent (matching the verification baseline pg-1.png); with it enabled, the indent renders (matching pg2-1.png).
- FMT-30.AC11: RTL: in one citeproc bibliography containing both English and Hebrew entries, with per-entry direction set from the first strong character (PDF-11), each entry hangs from its own start side. Hebrew entries begin flush right with continuation lines indented from the right, and English entries begin flush left with continuation lines indented from the left. Verified on the rendered PDF with entries long enough to wrap at least twice.
- FMT-30.AC12: A document with no citations gets no added `#refs` block: rendering fixture t6 (no citations) yields a .typ with no refs block and no hanging-indent rule, and a PDF with no empty bibliography section or heading.
- FMT-30.AC13: Round trip: the `#refs` div the filter adds automatically exists only in the render pipeline and is never written into the .qmd. Opening, rendering, and saving fixture t4 with no edits leaves the .qmd byte-identical, with no `::: {#refs}` added, and an explicit `#refs` div the author wrote (t5) is preserved byte-for-byte.

### M9 (1 item completed)

#### CIT-07 — Citation style selection

- Priority: P0
- Dependencies: CORE-06, CIT-06, CORE-10, CORE-01
- Diff risk: MED
- Description: Choose a bundled or custom CSL style and apply it consistently to the editor and PDF.

- CIT-07.AC1: The bundled offline styles are Chicago author-date, Chicago notes and bibliography, APA 7, MLA 9, and IEEE, and the user can select an additional local .csl file.
- CIT-07.AC2: Selecting APA 7 for a document without csl appends only a csl path if the document already uses Pandoc citeproc; if it does not, the editor offers the explicit conversion in PDF-07 and changes the citation method only after confirmation. Existing YAML keys keep their order.
- CIT-07.AC3: Selecting a bundled style copies its CSL file into a document- or project-relative folder and writes that relative path, so quarto render from a terminal can use the same style without the app.
- CIT-07.AC4: Opening an existing document with no csl field previews the effective inherited style and does not add csl or citeproc to the file.
- CIT-07.AC5: Loading an invalid XML or non-CSL file shows an error and leaves the previous style and document unchanged.
- CIT-07.AC6: If the document specifies lang, the preview uses that locale when the citation processor supports it.
- CIT-07.AC7: RTL: Selecting a CSL style and setting lang: he previews with he-IL locale terms when supported; lang: ar uses ar locale data when available. The style dropdown anchors to its control and displays Hebrew and Arabic style names correctly; if a locale is unavailable, the editor shows a warning and falls back to English without reversing RTL paragraphs.
- CIT-07.AC8: RStudio comparison: Switching the document to APA 7 takes at most 5 actions, with 0 modal dialogs and 0 manual YAML edits: open the inline citation-style picker, type apa, and select APA 7. RStudio: about 13 typed keystrokes to add csl: apa.csl in YAML, plus navigation to the front matter (reconstructed from docs/source, not measured).
- CIT-07.AC9: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, perform the feature's main citation action. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

### M10 (5 items completed)

#### FMT-10 — Pipe table editing

- Priority: P1
- Dependencies: CORE-02, CORE-05, CORE-10
- Diff risk: HIGH
- Description: Insert and edit simple tables with inline row and column controls.

- FMT-10.AC1: Inserting a table with two columns and three rows in total saves a valid pipe table with one header row, one delimiter row, and two body rows.
- FMT-10.AC2: Changing one cell of an existing pipe table changes only the row containing that cell and does not realign other rows.
- FMT-10.AC3: Tab moves to the next cell, Shift+Tab moves to the previous cell, and Tab in the last cell appends one row while leaving all existing table rows byte-identical.
- FMT-10.AC4: Alignment markers :---, :---:, and ---: are retained when editing cell content.
- FMT-10.AC5: Adding or deleting a column changes only the affected table; grid tables and complex spanned tables remain editable as raw nodes if the visual table editor does not support them.
- FMT-10.AC6: A table with caption and {#tbl-results} retains both when a cell is edited.
- FMT-10.AC7: RTL: A table placed in ::: {dir="rtl"} displays its first source column on the right; without a wrapper, the first header cell's first strong character determines table direction. Each cell detects its own text direction unless overridden; Tab advances through logical source-column order, and Left/Right at a cell boundary move to the visually adjacent cell.
- FMT-10.AC8: RStudio comparison: Pressing Alt+Cmd/Ctrl+T inserts a default table and places the caret in its first cell, so inserting a table and being ready to edit one cell takes at most 1 action, with 0 modal dialogs; editing that cell changes only its row. RStudio: 3 actions, consisting of the table shortcut, confirmation in 1 modal dialog, and a click in the cell (reconstructed from docs/source, not measured).
- FMT-10.AC9: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, edit one cell of the fixture's table. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### FMT-11 — Images, captions, and image paste

- Priority: P1
- Dependencies: CORE-02, CORE-05, CORE-03, CORE-10
- Diff risk: MED
- Description: Insert local images by pasting or dropping files and set captions and cross-reference labels.

- FMT-11.AC1: Pasting a PNG screenshot saves it to a document-relative assets folder and inserts a Markdown image with a relative path; dropping a local image copies it similarly.
- FMT-11.AC2: Setting the caption Field map and label fig-map on an image saved as assets/field-map.png saves ![Field map](assets/field-map.png){#fig-map}.
- FMT-11.AC3: Changing only the width of an existing image preserves its caption, path, and other attributes and their order.
- FMT-11.AC4: Two different pasted images with the same filename receive distinct filenames and do not overwrite each other.
- FMT-11.AC5: A failed image copy does not insert a broken image reference; undo removes the inserted image node from the document.
- FMT-11.AC6: Remote image URLs in a document are not downloaded automatically.
- FMT-11.AC7: RTL: Inserting an image named מפה.png or خريطة.png preserves the filename and relative path. A Hebrew or Arabic caption displays RTL, while an explicit direction wrapper overrides it; editing only the caption changes neither the image path nor neighboring content.
- FMT-11.AC8: RStudio comparison: Pasting a clipboard screenshot, clicking the image's inline caption field, typing Map, and pressing Enter adds the captioned image in at most 6 actions, with 0 modal dialogs. RStudio: 7 actions for the same caption, consisting of paste, double-click, 3 caption characters, and confirmation, with 1 modal dialog (reconstructed from docs/source, not measured).
- FMT-11.AC9: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, insert one image. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### CORE-07 — Crash recovery

- Priority: P1
- Dependencies: CORE-03, CORE-10, CORE-01
- Diff risk: LOW
- Description: Keep recoverable local snapshots of unsaved documents without rewriting the .qmd file itself.

- CORE-07.AC1: After typing an edit and waiting 3 seconds, terminating the app process and reopening it offers to restore the unsaved edit.
- CORE-07.AC2: Before an explicit save, the on-disk .qmd file remains byte-identical while recovery snapshots are written.
- CORE-07.AC3: Restoring a snapshot and saving produces the same bytes as saving the unsaved state before the crash.
- CORE-07.AC4: Saving or explicitly discarding removes the recovery snapshot for that document.
- CORE-07.AC5: An untitled document with unsaved content is also recoverable.
- CORE-07.AC6: RTL: After entering Arabic and Hebrew text and setting one paragraph to LTR, terminating the app and restoring the recovery snapshot reproduces the same Unicode content and directional wrapper; saving then yields the same bytes as saving before termination.
- CORE-07.AC7: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, recover and save a one-word edit. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### CORE-08 — External file change detection

- Priority: P1
- Dependencies: CORE-03, CORE-05, CORE-10, CORE-01
- Diff risk: MED
- Partial work earlier in: M1
- Description: Detect changes made to an open .qmd file outside the editor and prevent silent overwrites.

- CORE-08.AC1: If an unmodified open document changes on disk, the editor reloads it and places the cursor at the same character offset if that text is unchanged, or at the nearest unchanged paragraph otherwise.
- CORE-08.AC2: If both the editor and disk contain changes, the editor shows a non-destructive choice to keep local changes, load the disk version, or compare them; Cmd/Ctrl+S does not silently overwrite the disk version.
- CORE-08.AC3: Saving from the editor itself does not trigger a false external-change warning.
- CORE-08.AC4: Reloading an externally changed file can be undone, and saving the reloaded file without edits retains its exact bytes.
- CORE-08.AC5: If the file is deleted externally, the editor keeps the open content and offers to save it to a new location.
- CORE-08.AC6: RTL: An external change to an Arabic paragraph appears in the conflict comparison with that paragraph displayed RTL and Latin citations isolated. Accepting the external version preserves its exact bytes, and the restored caret maps to the correct logical position in mixed text.
- CORE-08.AC7: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, reload an external one-word edit and save. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### CORE-09 — Find and replace in the document

- Priority: P1
- Dependencies: CORE-04, CORE-10, CORE-01
- Diff risk: MED
- Description: Find and replace text in visual mode, with access to raw source matches.

- CORE-09.AC1: Cmd/Ctrl+F opens an in-window find bar and highlights all matches; Cmd/Ctrl+H or the bar's replace control opens replacement fields.
- CORE-09.AC2: Replacing one occurrence of interview with conversation in a hard-wrapped CRLF paragraph changes only that word.
- CORE-09.AC3: Replace All with three matches changes exactly three ranges and is reversed by one undo.
- CORE-09.AC4: Case-sensitive, whole-word, and regular-expression options return the expected matches for Interview, interview, and interviews.
- CORE-09.AC5: Visual-mode replacement does not alter hidden citation keys or raw code cells; those matches are available in source mode.
- CORE-09.AC6: RTL: Searching for سلام matches Arabic text regardless of optional diacritics when the diacritic-insensitive option is enabled, and שלום matches שָׁלוֹם; exact mode returns only exact matches. Replacing a match in אמר Said ועוד changes only the matched logical characters, and highlights follow the visual bidi segments.
- CORE-09.AC7: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, replace one word in the first paragraph. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

### Deferred (5 items, all P2)

#### FMT-13 — Inline and display math

- Priority: P2
- Dependencies: CORE-02, CORE-05, CORE-10
- Diff risk: LOW
- Deferred: not scheduled in v1.
- Description: Insert and visually preview inline and display equations.

- FMT-13.AC1: Typing $x^2$ displays an inline rendered equation and saves $x^2$.
- FMT-13.AC2: A display equation $$ x = 1 $$ {#eq-one} displays as a block and can be referenced with @eq-one.
- FMT-13.AC3: Currency text such as $5 and $10 is not converted into an equation.
- FMT-13.AC4: Clicking an equation opens inline editing of its TeX source; closing without changes leaves the source unchanged.
- FMT-13.AC5: Invalid TeX displays a local error marker and retains the entered source.
- FMT-13.AC6: RTL: In המשפט $x^2 + y$ נכון and الجملة $x^2 + y$ صحيحة, inline math remains an isolated LTR unit, as does display math. Moving Left or Right across inline math crosses it as one unit, and Shift-selecting it preserves the surrounding RTL text.
- FMT-13.AC7: RStudio comparison: Inserting an inline equation with the inline-equation shortcut, which inserts paired dollar delimiters, and typing x^2 saves $x^2$ and shows a live preview in at most 4 keystrokes, with 0 modal dialogs; Shift+Alt+M is the inline-equation shortcut. RStudio: 5 keystrokes to type $x^2$ (reconstructed from docs/source, not measured).
- FMT-13.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, edit the fixture's equation. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

#### FMT-22 — Save and reuse project style sets

- Priority: P2
- Dependencies: CORE-01, CORE-10, FMT-14, CORE-06, FMT-21, PDF-06
- Diff risk: MED
- Deferred: not scheduled in v1.
- Description: Export and import reusable sets of named paragraph styles across projects.

- FMT-22.AC1: Saving the current style set writes a portable bundle containing the layout extension and styles.yml, with no absolute paths.
- FMT-22.AC2: Importing that bundle into another project makes the same named styles available and adds the necessary filters entry once.
- FMT-22.AC3: If the destination contains a style with the same class and a different definition, the app shows both definitions and offers to keep the existing style, replace it, or import the incoming style separately before writing files.
- FMT-22.AC4: A style set can be referenced through metadata-files or supplied by a Quarto format extension; applying it changes only YAML and extension files.
- FMT-22.AC5: RTL: Exporting and reimporting a style set with Hebrew and Arabic style names preserves those names exactly. The import panel mirrors in RTL UI, Start and End definitions remain logical in the receiving document, and any Inside and Outside margin settings follow that document's binding.
- FMT-22.AC6: Round trip: Open and save an unmodified fixture containing this feature, including existing layout wrappers and YAML comments; the saved file is byte-identical. Then change one paragraph's style after importing a style set; only the touched lines change, plus the minimal blank separators required for a newly inserted block, and list spacing, escapes, footnotes, and unrelated layout settings remain unchanged.
- FMT-22.AC7: Standalone render: After saving, close the app and run plain quarto render paper.qmd in the project; the resulting PDF is visually identical to the app's Typst PDF for the same fixture, with the same page count, text positions, and fonts.
- FMT-22.AC8: RStudio baseline — reconstructed from docs/source, not measured: RStudio takes 3 steps: (1) copy the filter or format extension, (2) edit _quarto.yml or metadata-files, and (3) verify the filter registration. In this editor, choose Export style set to export or Import style set to import. The editor completes the same task in the editing surface or an inline panel, without a modal dialog.

#### LIB-06 — Optional BibLaTeX export

- Priority: P2
- Dependencies: LIB-01, LIB-05
- Diff risk: LOW
- Deferred: not scheduled in v1.
- Description: Export the global canonical CSL-JSON library to BibLaTeX only when the user explicitly requests an interoperability export.

- LIB-06.AC1: Exporting an article-journal CSL-JSON record by Smith in 2020 with key smith2020 produces an @article{smith2020, ...} entry with matching author, title, year, and journal.
- LIB-06.AC2: Characters &, %, $, #, _, and braces in metadata are escaped so that the generated file imports back through Pandoc with the original text.
- LIB-06.AC3: The same records generate BibLaTeX and CSL-JSON entries with matching keys, authors, titles, years, and DOI; repeated BibLaTeX exports are byte-identical.
- LIB-06.AC4: quarto pandoc reads the exported file as biblatex, and a Typst render with citeproc: true using the exported file resolves its citations through Pandoc citeproc.
- LIB-06.AC5: If the destination contains a bibliography file not previously generated by the editor, generation refuses to overwrite it and reports the conflict.
- LIB-06.AC6: Conversion losses are reported per record and do not alter the global CSL-JSON library. Saving, importing, inserting citations, and rendering a new document create no .bib file; only an explicit BibLaTeX export does, and that export does not change the document's bibliography field.
- LIB-06.AC7: RTL: Explicit BibLaTeX export writes Hebrew and Arabic authors and titles as UTF-8 with logical character order, preserves Hebrew and Arabic diacritics, and imports back through Pandoc with the same text.

#### LIB-14 — Portable project reference package

- Priority: P2
- Dependencies: LIB-01, LIB-05, LIB-07, LIB-08, LIB-13, CORE-10
- Diff risk: LOW
- Deferred: not scheduled in v1.
- Description: Export a portable project containing the cited CSL-JSON references needed to reproduce its documents.

- LIB-14.AC2: The package includes an identity mapping sufficient to reimport references with the same citekeys.
- LIB-14.AC3: Running quarto render --to typst on the exported document succeeds on a system without the original library.
- LIB-14.AC4: Private interview notes and absolute local attachment paths are excluded from the exported package.
- LIB-14.AC5: Missing referenced images are listed in the export report.
- LIB-14.AC6: RTL: A portable package preserves Hebrew and Arabic document, image, and bibliography filenames and includes the RTL rendering filter, bundled fonts, and font licenses. When the package needs to enable that filter, it asks for consent and adds only relative paths in the exported copy.
- LIB-14.AC7: The exported project retains citeproc: true and its cited-subset CSL-JSON bibliography, and plain quarto render processes its citations with Pandoc citeproc while the app is closed.
- LIB-14.AC8: Exporting a project creates a separate folder containing the original .qmd files byte-for-byte, the project's cited-subset CSL-JSON bibliography, referenced CSL files, and referenced local images; it does not export the entire global library.

#### PDF-08 — Secondary export formats

- Priority: P2
- Dependencies: PDF-02, PDF-04, CORE-10
- Diff risk: LOW
- Deferred: not scheduled in v1.
- Description: Export documents to HTML, Word, and PDF through LaTeX as secondary options.

- PDF-08.AC1: The Export menu offers HTML, DOCX, and PDF (LaTeX), while the primary PDF button remains Typst.
- PDF-08.AC2: Choosing DOCX runs quarto render <file> --to docx; choosing HTML uses html, and choosing PDF (LaTeX) uses pdf.
- PDF-08.AC3: If LaTeX is unavailable, the LaTeX export shows a configuration message without affecting Typst rendering.
- PDF-08.AC4: Exporting does not change the document's front matter or add a format entry.
- PDF-08.AC5: Errors from secondary exports appear in the same diagnostics panel.
- PDF-08.AC6: RTL: HTML export writes dir="rtl" and the appropriate lang for Hebrew and Arabic content; DOCX export sets RTL paragraph properties for those paragraphs. LaTeX export of RTL content uses XeLaTeX or LuaLaTeX with Babel or Polyglossia and Hebrew and Arabic fonts, or offers that choice without silently rewriting the document.
- PDF-08.AC7: HTML, DOCX, and LaTeX exports use Pandoc citeproc and the same project CSL-JSON bibliography, producing citations consistent with the Typst PDF.

### Merged item CIT-04 (merged into CIT-02; not an active item)

The JSON still marks these criteria active, but they belong to the merged item CIT-04. They are not separate requirements: their behavior is covered by CIT-02.AC5 and CIT-02.AC6.

#### CIT-04 — Suppress author in parenthetical citations (merged-into:CIT-02)

- CIT-04.AC1: Typing [-@, selecting Smith, and typing ] saves [-@smith2020].
- CIT-04.AC2: With the caret inside [@smith2020, p. 12], the inline action "Hide author" changes it to [-@smith2020, p. 12]; applying it again restores the original form.
- CIT-04.AC3: In [@knuth1984; @smith2020], hiding the author of the second source changes only that source, producing [@knuth1984; -@smith2020].
- CIT-04.AC4: In Chicago author-date, [-@smith2020] previews as (2020).
- CIT-04.AC5: A narrative citation @smith2020 does not offer the hide-author action.

### Retired criteria (do not implement or cite as requirements)

- ~~LIB-01.AC1: Every stored record is UTF-8 text beginning with TY  - <type> and ending with ER  -, with each field written as a two-character tag followed by two spaces, a hyphen, and a space.~~ — Retired: Canonical RIS record syntax was replaced by a global CSL-JSON library requirement.
- ~~LIB-01.AC2: Repeated AU and KW fields, their order, unknown tags, and multiline abstract continuation lines survive saving and reloading.~~ — Retired: The original RIS field-preservation check was replaced by the structure of the global CSL-JSON store.
- ~~LIB-01.AC3: A write that is missing TY, lacks ER, or contains an invalid tag is rejected, and the previous stored record remains intact; there is no storage API that persists reference metadata only as BibTeX or CSL-JSON.~~ — Retired: RIS syntax validation was replaced by structural validation of CSL-JSON records.
- ~~LIB-07.AC2: JOUR, BOOK, CHAP, THES, RPRT, CONF, ELEC, and interview records map to documented CSL types; an unknown type maps to document and produces a diagnostic.~~ — Retired: Mapping RIS types to CSL types was replaced by copying records directly from the CSL-JSON library.
- ~~LIB-10.AC4: Generated CSL-JSON retains the surviving record; a render-time filter and the live preview resolve alias keys to it without modifying the .qmd file, and a document citing both original keys renders one bibliography entry.~~ — Retired: Render-only alias resolution was replaced by exporting cited aliases for standalone rendering.
- ~~LIB-14.AC1: Exporting a project creates a separate folder containing the original .qmd files byte-for-byte, canonical RIS for cited references, generated CSL-JSON bibliography files, referenced CSL files, and referenced local images.~~ — Retired: The portable package no longer includes a separate canonical RIS copy.
- ~~PDF-01.AC1: On Linux, macOS, and Windows, the app detects a Quarto executable from PATH or a user-selected location and displays the version returned by quarto --version.~~ — Retired: Cross-platform detection from PATH or a selected path was replaced by PATH detection for system Quarto inside Distrobox.
- ~~PDF-01.AC2: If Quarto is missing, the PDF button shows an inline message explaining where to configure or install it; editing remains available.~~ — Retired: This position previously described the missing-Quarto message.
- ~~PDF-01.AC3: The app checks Typst availability with quarto typst --version and does not require a separate LaTeX installation for Typst.~~ — Retired: This position previously checked Typst availability.
- ~~PDF-01.AC4: A missing, non-executable, or invalid executable path produces a clear error and can be corrected without restarting the app.~~ — Retired: This position previously handled invalid executable paths.
- ~~PDF-07.AC2: If the effective processor is native Typst and the installed version cannot read CSL-JSON, rendering stops before producing a broken PDF and shows an inline warning. The app does not silently change the document or create a bibliography.~~ — Retired: Stopping a render on incompatible native Typst citations was replaced by applying Pandoc citeproc for that render.
- ~~PDF-07.AC4: An existing document using native Typst citations remains unchanged; the editor indicates that its PDF may differ from the live preview.~~ — Retired: Retaining native Typst citations for existing documents was replaced by deferring native Typst citations.
- ~~PDF-10.AC1: Opening a document containing an executable {python} cell and clicking PDF for the first time asks whether to execute its code, render without execution, or cancel.~~ — Retired: The initial trust prompt was replaced by default R execution and the separate CORE-11 consent flow.
- ~~PDF-10.AC2: Choosing render without execution runs quarto render <file> --to typst --no-execute and does not edit the document.~~ — Retired: Disabling execution through the initial prompt was replaced by a per-document execution toggle.
- ~~PDF-10.AC3: Trusting a project remembers that decision locally and does not prompt on every subsequent render.~~ — Retired: Remembering project trust was replaced by storing the execution toggle in app-side state.
- ~~PDF-10.AC4: A document with no executable code renders without a trust prompt.~~ — Retired: Skipping the trust prompt for documents without code was replaced by re-enabling execution.
- ~~PDF-10.AC5: Closing the prompt with cancel starts no render process.~~ — Retired: Canceling the initial trust prompt was replaced by requirements for side-effect-free execution toggling.
- ~~FMT-30.AC2: The filter applies the setting to bibliography entries generated by Pandoc citeproc from the project's CSL-JSON bibliography, both in CIT-11's {#refs} block and in the default bibliography at the end of the document. It does not depend solely on #show bibliography, which targets Typst's native bibliography.~~ — Retired: Relied on a generic filter or #show bibliography approach; verification render showed #show bibliography never fires under citeproc, replaced by FMT-30.AC9-AC10 (post-quarto filter on the #refs div).
