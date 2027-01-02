# Design Handoff — Direction A ("Scholarly Paper & Inspector")

Replaces the legacy Block Palette / source-tab handoff. Authoritative references: `docs/design/ui-design-language.md`, `docs/design/design-tokens.md`, `docs/design/typography.md`, `docs/design/rtl-rules.md`, `docs/design/wireframes.md`, `docs/design/component-specs.md`, and `docs/design/mocks/README.md`.

**If any mockup image conflicts with the written rules, the written rules win.**

---

## 1. Non-Negotiable Architecture Rules
1. **English-only LTR UI, never mirrored:** Left drawer stays left (`Outline`, `Library` only — no `Files` tab), right Inspector stays right, toolbar starts left. Only document blocks/text run RTL.
2. **No raw Markdown on screen:** Except inside an explicit `Show source` box (one button per block; `Ctrl/Cmd+Shift+F4` for the whole document, from M3).
3. **No removed legacy chrome:** No Block Palette, no source/preview tabs, no Page View or Continuous/Page toggle, no Underline button, no comments, no per-cell `Silence` switch, and no File/Undo/Redo buttons in the toolbar.
4. **R status pill is conditional:** Show `Not yet trusted` / `R on` only when the document contains executable code. One switch per document.
5. **Contrast & fonts:** Bundle SIL OFL 1.1 fonts (`Noto Serif`, `Noto Serif Hebrew`, `Noto Naskh Arabic`, `Inter`, `IBM Plex Sans Hebrew/Arabic`, `JetBrains Mono`). Use dark-mode `--color-text-muted: #928F86` (**4.93:1** on `#22221F` dark popovers, **5.34:1** on `#1B1B19` canvas).

---

## 2. Physical Keyboard Shortcut Contract (`KeyboardEvent.code`)
All shortcuts bind to physical keys so they work identically on English, Hebrew, and Arabic keyboard layouts:

| Command | Shortcut | Physical Key | Milestone |
|---|---|---|---|
| Bold / Italic / Strikeout | `Ctrl/Cmd+B` / `I` / `Shift+X` | `KeyB`, `KeyI`, `KeyX` | M1b |
| Insert / Edit Link | `Ctrl/Cmd+K` | `KeyK` | M1b |
| Show the whole document's source | `Ctrl/Cmd+Shift+F4` | `F4` | M3 |
| Insert Citation | `[[`, `\\`, `[@`, `Ctrl/Cmd+Shift+F8` | `F8` | M2a |
| Command Palette | `Ctrl/Cmd+Shift+P` | `KeyP` | Later |

---

## 3. Milestone Implementation Sequence

### M1b — Core Visual Editor (No Drawers, No Inspector, No Citations)
- Single-row toolbar (groups b–e: Style list, Bold/Italic/Strikeout/Inline code/Link, Bulleted/Numbered/Quote, Direction `Auto / Right-to-left / Left-to-right`).
- Continuous Paper canvas (`~66ch`), light (`#FAF9F6`) and warm charcoal dark (`#1B1B19`).
- Document settings card (read-only Title, Language, Direction, `Show source`, no YAML).
- Locked formatted blocks (table, callout, image+caption, equation, code cell without fences) with in-place `Show source` / `Hide source`.
- Calm neutral unreadable-block card (`This part can't be shown` + `Show source`).
- Read-only footnote popover and non-modal inline link popover (`Ctrl/Cmd+K`).
- Full RTL document rendering for Hebrew and Arabic (Naskh): quote bar on RIGHT, list numbers on RIGHT, table column 1 on RIGHT, mixed LTR paragraphs.
- Narrow-window single-row toolbar collapse.
- *Soon after M1b:* Left drawer `Outline` tab and quiet bottom status bar word count.

### M2a — Citation Trigger, Page Numbers & Invalid Chips
- Toolbar `Cite` button. The `Library` tab comes in M4, and the `Footnote` button in M5 with FMT-12.
- Importing CSL-JSON, which Amendment 3 puts in M2a, has no design yet. It needs a place outside the drawer.
- A page number typed after choosing a source, **directly inside the citation chip on the document line** (focus never moves into the popover), with a compact read-only preview below. A bare number becomes a page; anything else is kept as typed.
- Citation chip: `(Said 1978, 45)` inline in prose, `<bdi dir="auto">` isolation, trailing punctuation directly to the LEFT of the chip in Hebrew/Arabic.
- Non-modal `[[` / `\\` / `[@` / `Ctrl/Cmd+Shift+F8` citation popover anchored to caret (left edge in LTR, **right edge in RTL**).
- Unresolved citation chip `(khalidi1997?)` in red invalid style with `Link or Add Reference` / `Remove citation`.

### M2b — Other Locators, Live Typst PDF Preview, and R Code Trust
- The rest of CIT-03: chapters, sections, prefixes and suffixes, in the same place.
- Split Live Typst PDF Preview (paginated white PDF pages beside the editor canvas).
- Inline R trust banner (`Run code` / `Don't run` / `Details`), conditional toolbar pill (`Not yet trusted` -> `R on`), inline code output, and **no per-cell `Silence` switch**.

### M4 — Multi-Script Reference Library & RIS Import
- `Library` tab in left drawer with English, Hebrew, and Arabic (Naskh) records (RTL records right-aligned), search, and RIS import dialog.

### M5 & M5L — Slash Menu & Text/Styles Inspector
- M5: `/` slash menu at paragraph start (replaces Block Palette).
- M5L: Right Inspector (`296px`) with `Text` (including Alignment) and `Styles` tabs.

### M7 — Page Setup Inspector
- `Page Setup` tab in right Inspector: paper size, orientation, logical `Inside (Binding)` / `Outside` margins, page numbers (no Page View, no UI mirroring option).

### M8 & M9 — Cited Inspector, Record Editor, BibTeX & DOI Import
- `Cited` tab in right Inspector, with the citation style (M9); structured Reference Record Editor (single status badge, e.g., `2 fields missing`); BibTeX files and DOI lookup in the Import dialog.

### Later
- Focus Mode, Floating Selection Bar, and Command Palette (`Ctrl/Cmd+Shift+P`).
