Status: APPROVED by Noam Sellam, 2026-12-30. Coding agents may proceed, halting for review after M2b and at every milestone after that.

Sibling files: milestones.md (all 13 milestones, their items, entry and exit criteria, tests and review stops); locked-decisions.md (locked decisions and hard constraints); backlog-summary.md (all 80 active backlog items, the CIT-04 merge, deferred items and retired criteria); citation-model.md (citations, library, citeproc, hanging indents and direction); bundle-format.md (.qmd output, round-trip rules, project layout and filters); runtime-pin.md (runtime versions and environment); acceptance-criteria.md (complete text of every acceptance criterion).

# CORE-10 and IME composition criteria

Repackaged from the Quarto Visual Editor executable specification, version 1.0, 2026-12-30 (plan revision 5.1, backlog v1), using the bundle state updated at 12:25 on 2026-12-30. No decision, criterion or backlog content was changed. References such as "section 5.4" inside quoted text refer to sections of that source specification; their content is reproduced in this set of files. Evidence paths are provenance only; nothing in the original archive is needed.

CORE-10 is P0. It starts partially in M1, completes in M2a except for CORE-10.AC15, and finishes in M2b with the real input-stack check.

## Milestone split

| Milestone | ID | Priority | Scope | Criteria listed in the milestone table | Dependencies |
|---|---|---|---|---|---|
| M1 | CORE-10 | P0 | **Partial** — Initial automatic direction and manual overrides for plain paragraphs. Full completion: M2a. | CORE-10.AC1, CORE-10.AC2, CORE-10.AC3, CORE-10.AC7 (subset) | CORE-02 (**partial**, from M1; full M3) |
| M2a | CORE-10 | P0 | Complete except CORE-10.AC15 (finishes M2b) — Shared RTL and mixed-direction editing foundation | CORE-10.AC1, CORE-10.AC2, CORE-10.AC3, CORE-10.AC4, CORE-10.AC5, CORE-10.AC6, CORE-10.AC7, CORE-10.AC8, CORE-10.AC9, CORE-10.AC10, CORE-10.AC11, CORE-10.AC12, CORE-10.AC13, CORE-10.AC14, CORE-10.AC15 | CORE-02 (**partial**, from M1; full M3) |

| Criterion | Milestone | Test method |
|---|---|---|
| CORE-10.AC1 | M2a; partial work starts in M1 | RTL editing tests |
| CORE-10.AC2 | M2a; partial work starts in M1 | RTL editing tests |
| CORE-10.AC3 | M2a; partial work starts in M1 | RTL editing tests |
| CORE-10.AC4 | M2a | RTL editing tests |
| CORE-10.AC5 | M2a | RTL editing tests |
| CORE-10.AC6 | M2a | RTL editing tests |
| CORE-10.AC7 | M2a; partial work starts in M1 | RTL editing tests |
| CORE-10.AC8 | M2a | RTL editing tests |
| CORE-10.AC9 | M2a | Synthetic composition events in Vitest/Playwright |
| CORE-10.AC10 | M2a | Synthetic composition events in Vitest/Playwright |
| CORE-10.AC11 | M2a | Synthetic composition events in Vitest/Playwright |
| CORE-10.AC12 | M2a | Synthetic composition events in Vitest/Playwright |
| CORE-10.AC13 | M2a | Synthetic composition events in Vitest/Playwright |
| CORE-10.AC14 | M2a | Synthetic composition events in Vitest/Playwright |
| CORE-10.AC15 | M2b (follow-up) | Real input on WebKitGTK through tauri-driver |

Plan revision 5.1 added CORE-10.AC9 to CORE-10.AC15 on 2026-12-30 at 12:08 (Asia/Jerusalem). AC1 to AC8 are unchanged. The M2a table lists all of CORE-10, while marking the item complete except for AC15.

## Composition rules

**No broken paragraph direction:** while composition is active, between compositionstart and compositionend, the editor does not recompute block direction. Direction is computed once after the text is committed, with no visible flicker.

**No half-typed glyphs split into separate nodes:** committed text stays contiguous. A Hebrew letter with niqqud, an Arabic letter with harakat, and lam-alef are never split across text nodes or marks. Cancelling composition leaves no partial characters.

- M0 defines the Tiptap/ProseMirror direction contract and the shared test harness. M1 implements it in src/editor/direction.ts. Paragraphs, headings, list items, and other text blocks get a direction attribute: auto renders as dir="auto", and explicit overrides render as dir="rtl" or dir="ltr". Extend the same contract to later block types.
- Let the browser apply Unicode Bidirectional Algorithm ordering. Put unicode-bidi: isolate on inline directional spans, citations, and inline code, so embedded Latin text, numbers, punctuation, and citations do not reorder the surrounding Hebrew or Arabic. If an embedded citation would disturb the browser's native dir="auto" detection, compute the effective direction with the precedence in 5.2 and apply it to the DOM without saving it.
- Use logical CSS properties (text-align: start, margin-inline-start, padding-inline-start) for alignment and list indentation.
- **Cursor and selection:** arrow keys move to the visually adjacent caret position across mixed-direction runs, and Shift+arrow extends the selection visually. Mouse clicks and drag selection map to visible text positions. Citations are atomic, so arrows cross them as a unit. Copy and paste keep logical Unicode order. Backspace and Delete do not separate Hebrew niqqud or Arabic combining marks from their base characters. Defer formatting and autocomplete until IME composition ends.

- **IME composition (CORE-10.AC9 to CORE-10.AC15).** Hebrew and Arabic input can arrive through an input method editor (IME), for example dead keys for niqqud and harakat through IBus or Fcitx5, although most Hebrew and Arabic Linux layouts type directly. While composition is active, between compositionstart and compositionend, the editor does not recompute block direction, does not run input rules, and does not open the citation picker or slash menu when the composing text contains the citation trigger, the bracketed citation trigger, or the slash trigger. Direction is computed once, after the text is committed, with no visible flicker. Committed text stays contiguous: a Hebrew letter with niqqud, an Arabic letter with harakat, and lam-alef are never split across text nodes or marks, and composing inside bold or italic, or next to a citation atom, leaves the mark and the atom intact. Cancelling composition leaves no partial characters in the document or the undo history, and one undo removes a whole committed word. Composition edits change only the touched lines, and composing then deleting back to the original gives a byte-identical save. Tests use synthetic composition events in Vitest/Playwright (M2a, CORE-10.AC9 to CORE-10.AC14) and real input on WebKitGTK through tauri-driver: direct keyboard input, IBus and Fcitx5 dead keys, and a CJK IME as a stress case (M2b follow-up, CORE-10.AC15).
- M1 provides Auto, RTL, and LTR controls for paragraphs. CORE-10 adds Ctrl+Shift+D for RTL and Ctrl+Shift+A for LTR.

## CORE-10 in full

### CORE-10 — Shared RTL and mixed-direction editing foundation

Provide shared Hebrew and Arabic direction detection, manual direction overrides, bidirectional cursor behavior, and popup positioning.

- Priority: P0; effort: L; milestone: M2a (partial work: M1); CORE-10.AC15 in M2b
- Dependencies: CORE-02
- Diff risk: MED — Automatic detection writes nothing, but an explicit direction override adds or changes a directional wrapper or attribute only for the selected content.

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

## IME verification tests

### M2a — synthetic composition events

- **M2a-CORE-10-main:** **Shared RTL and mixed-direction editing foundation:** Verify Provide shared Hebrew and Arabic direction detection, manual direction overrides, bidirectional cursor behavior, and popup positioning.. Covers CORE-10.AC1, CORE-10.AC2, CORE-10.AC3, CORE-10.AC4, CORE-10.AC5, CORE-10.AC6, CORE-10.AC8. **RTL case:** In a document without an explicit direction, each paragraph, heading, list item, and table cell takes its direction from its first strong…; Controls labeled Auto, Right-to-left, and Left-to-right set the direction of selected blocks; Ctrl+Shift+D sets RTL and Ctrl+Shift+A sets… (CORE-10.AC1, CORE-10.AC2, CORE-10.AC3, CORE-10.AC4, CORE-10.AC5, CORE-10.AC6, CORE-10.AC8).
- **M2a-CORE-10-fidelity:** Open and save the preservation fixture byte-for-byte, then perform this item's edit and assert that only intended lines change. Covers CORE-10.AC7. **RTL case:** repeat with Hebrew and Arabic text and direction markup (CORE-10.AC1, CORE-10.AC2, CORE-10.AC3, CORE-10.AC4, CORE-10.AC5, CORE-10.AC6, CORE-10.AC8).
- **M2a-CORE-10-AC9-ime:** Synthetic composition-event tests (`compositionstart`, `compositionupdate`, `compositionend`) in Vitest/Playwright. IME direction stability: block direction is never recomputed while composition is active (between compositionstart and compositionend). Typing the first composed character into an empty Auto block leaves its direction unchanged until the character is committed; after commit, the first-strong-character rule runs once with no visible flicker (no intermediate direction frame in a recorded test). Covers CORE-10.AC9. **RTL case:** run separate Hebrew and Arabic composition cases, including niqqud and harakat.
- **M2a-CORE-10-AC10-ime:** Synthetic composition-event tests (`compositionstart`, `compositionupdate`, `compositionend`) in Vitest/Playwright. IME no node splitting: a composed Hebrew letter with niqqud, an Arabic letter with harakat, and a lam-alef sequence each end up as contiguous text in a single text node within their paragraph. No grapheme cluster is split across text nodes or marks, no extra empty nodes or marks are created, and the serialized .qmd contains exactly the committed characters, with nothing duplicated or dropped. Covers CORE-10.AC10. **RTL case:** run separate Hebrew and Arabic composition cases, including niqqud and harakat.
- **M2a-CORE-10-AC11-ime:** Synthetic composition-event tests (`compositionstart`, `compositionupdate`, `compositionend`) in Vitest/Playwright. IME marks and atoms: composing inside a bold or italic run keeps the mark unbroken, composing directly next to a citation atom never breaks or enters the atom, and the caret ends immediately after the committed text. Covers CORE-10.AC11. **RTL case:** run separate Hebrew and Arabic composition cases, including niqqud and harakat.
- **M2a-CORE-10-AC12-ime:** Synthetic composition-event tests (`compositionstart`, `compositionupdate`, `compositionend`) in Vitest/Playwright. IME triggers and cancel: typing `@`, `[@`, or `/` during composition opens no picker or menu, and they work normally after commit. Cancelling composition with Escape or by blurring leaves no partial characters in the document or in the undo history. Covers CORE-10.AC12. **RTL case:** run separate Hebrew and Arabic composition cases, including niqqud and harakat.
- **M2a-CORE-10-AC13-ime:** Synthetic composition-event tests (`compositionstart`, `compositionupdate`, `compositionend`) in Vitest/Playwright. IME undo: a single undo after a committed word removes the whole committed text, never half a grapheme, and redo restores it exactly. Covers CORE-10.AC13. **RTL case:** run separate Hebrew and Arabic composition cases, including niqqud and harakat.
- **M2a-CORE-10-AC14-ime:** Synthetic composition-event tests (`compositionstart`, `compositionupdate`, `compositionend`) in Vitest/Playwright. IME round trip: a file edited only through composition sessions changes only the touched lines, and composing then deleting back to the original text yields a byte-identical save. Covers CORE-10.AC14. **RTL case:** run separate Hebrew and Arabic composition cases, including niqqud and harakat.

### M2b — real input stack

- **test_core10_ime_ibus_fcitx5_webkitgtk:** Named follow-up check for CORE-10, run on real WebKitGTK through `tauri-driver`. IME real input stack: tests cover direct keyboard input (most Hebrew and Arabic Linux layouts don't compose) and true composition via dead keys for niqqud and harakat through IBus and Fcitx5, plus a CJK IME as a composition-event stress case. They run on real WebKitGTK through tauri-driver, in addition to synthetic composition-event tests in Vitest/Playwright. Covers CORE-10.AC15. **RTL case:** Hebrew and Arabic direct keyboard input and composition of niqqud and harakat through both IBus and Fcitx5.
- **test_mixed_rtl_pdf_direction:** Render the mixed Hebrew + Arabic + Latin fixture and check per-paragraph and per-bibliography-entry direction, including an English bibliography entry inside a Hebrew document and its final period, Arabic shaping, and bundled Noto Naskh Arabic. Covers PDF-11.AC1, PDF-11.AC2, PDF-11.AC3, PDF-11.AC4, CORE-10.AC8. **RTL case:** mixed Hebrew, Arabic, and Latin.

## Direction encoding in .qmd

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

## Review stops

M2b is the first shippable build. Stop for human review at the end of M2b and at every milestone boundary. A milestone is done only when all of its verification tests pass, all earlier tests still pass, and its diff-risk gate passes. A failing RTL case blocks the milestone, except inside a non-blocking RStudio comparison.

The test environment uses Vitest, Rust cargo test and Playwright with mocked IPC, plus tauri-driver with WebKitWebDriver (xvfb in CI) for real-desktop tests, because WebKitGTK can differ from Chromium.

## Source and timing

**IME addition after revision 5.** At 12:08 (Asia/Jerusalem) on 2026-12-30, CORE-10 gained CORE-10.AC9 to CORE-10.AC15 for IME composition, and the plan moved to revision 5.1 to place them: AC9 to AC14 in M2a with synthetic composition tests, and AC15 in M2b as a real IBus/Fcitx5 check on WebKitGTK through tauri-driver. This spec follows revision 5.1 and the current backlog.
