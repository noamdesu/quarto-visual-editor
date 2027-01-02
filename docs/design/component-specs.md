# Component Specifications — Direction A ("Scholarly Paper & Inspector")

Replaces the legacy Block Palette / source-tab specs. All components consume tokens from `docs/design/design-tokens.md` and `docs/design/ui-design-language.md` (revised 2027-01-02).

**Global UI invariants:**
- English-only LTR app shell (never mirrored for Hebrew/Arabic documents).
- No raw Markdown on screen except inside an explicit `Show source` box (one button per block; `Ctrl/Cmd+Shift+F4` for the whole document, from M3).
- No Block Palette, no source/preview tabs, no Page View, no comments, no Files tab, no Underline button, no per-cell `Silence` switch.
- All normal text meets WCAG 2.2 AA (>= 4.5:1), including dark-popover muted text `#928F86` on `#22221F` (**4.93:1**).

---

## 1. Single-Row Top Toolbar (`44px`)
- **Groups in strict left-to-right order:**
  - **(a)** Drawer toggle *(post-M1b)*
  - **(b)** Style dropdown: `Normal text`, `Heading 1`–`Heading 6`
  - **(c)** Inline formatting: `Bold`, `Italic`, `Strikeout`, `Inline code`, `Link` *(no Underline)*
  - **(d)** Block structure: `Bulleted list`, `Numbered list`, `Quote`
  - **(e)** Paragraph direction: `Auto` / `Right-to-left` / `Left-to-right`
  - **(f)** Later milestones: `Footnote`, `Cite`, and at the right end `Preview`, `Inspector`, plus the document-level `R on` / `Not yet trusted` pill **only when the document contains code**.
- **Excluded:** File commands, Undo, Redo (system menu bar); Alignment (`Inspector → Text`); drawer or source/preview tabs; app name/logo; Share/AI/cloud/account/comment/Zotero icons.
- **Narrow layout (`< 960px`):** Lists collapse into a single list dropdown and Direction collapses into a compact dropdown so the toolbar stays strictly one row.
- **Accessibility:** `role="toolbar"`, `32×32px` minimum hit targets, physical-key tooltips.

## 2. Document Settings Card (M1b)
- **Location:** Top of the writing canvas, above the document heading.
- **Fields:** Read-only `Title`, `Language` dropdown (`Hebrew`, `Arabic`, `English`; it shows `Not set`, or any other language the document sets), `Direction` three-way control (`Auto`, `Right-to-left`, `Left-to-right`), and a quiet `Show source` button.
- **Rule:** Never displays raw YAML frontmatter unless `Show source` is clicked.

## 3. Writing Canvas (Continuous Paper Only)
- **Geometry:** Centered `~66ch` prose column (`720px` max, `58ch` min) on `--color-bg-canvas` (`#FAF9F6` light / `#1B1B19` warm charcoal dark — never a cream sheet in dark mode).
- **No Page View:** Paginated layout lives exclusively in the Live Typst PDF Preview.
- **Bidi content rules:** Per-paragraph `dir="auto"` (first-strong) or explicit override. In RTL paragraphs: quote bar on the RIGHT, list bullets/numbers on the RIGHT, table column 1 on the RIGHT.

## 4. Locked Block Wrapper & Inline Source Toggle (M1b)
- **Applies to:** Tables, callouts, images with captions, equations, and R code cells before native visual editing lands.
- **Collapsed (default) state:** Block renders formatted with a label that says what it is (e.g., `Table: can't be edited here yet`) and a `Show source` button, both also for a screen reader. A lock icon may stand beside the label, never in its place. Code cells render without backtick fences.
- **Expanded (`Show source`) state:** Expands in place as a `dir="ltr"` JetBrains Mono box, where the source can be edited, with a `Hide source` button.

## 5. Unreadable Block Notice (M1b)
- **Appearance:** Calm neutral surface card (`--color-bg-surface`, `--color-border-default`, **not red and not styled as an error**).
- **Copy & action:** Single line `This part can't be shown` + quiet `Show source` button.

## 6. Read-Only Footnote Popover (M1b) & Inline Link Popover (M1b)
- **Footnote Popover:** Non-modal popover anchored beside the superscript footnote number; displays formatted footnote text read-only.
- **Inline Link Popover (`Ctrl/Cmd+K`):** Non-modal compact popover beside selected text with URL input, `Apply` button, and `Remove link` text action. Never a modal dialog.

## 7. Citation Chip & Non-Modal Citation Popover (M2a / M2b)
- **Chip anatomy:** Always displays both parentheses inside the chip, e.g., `(Said 1978, 45)`, inline inside the sentence (never on its own line). Multi-cites wrap each inner cite in `<bdi dir="auto">`.
- **RTL punctuation rule:** In Hebrew and Arabic prose, trailing punctuation sits directly to the **LEFT** of the chip, with no punctuation before it.
- **Invalid citation chip (M2a):** Unresolved keys render in `--color-chip-invalid-*` as `(khalidi1997?)` (no fabricated author/year). Clicking opens a compact popover: `Reference not found in library`, `Link or Add Reference`, and `Remove citation`.
- **Phase 1 — Trigger & Search (M2a):** Opened by `[[`, `\\`, `[@`, or `Ctrl/Cmd+Shift+F8`. Anchored `6px` below the caret: left edge aligned to caret in LTR paragraphs, **right edge aligned to caret in RTL paragraphs**. `Esc` restores literal typed characters.
- **Phase 2 — Inline Locator Entry (M2a for a bare page number, M2b for the rest of CIT-03):** After choosing a source, focus **stays on the document line inside the chip being made** (e.g., `(Said 1978, 45|)`). Focus never moves to an input inside the popover. A compact read-only preview popover beneath the chip displays `Preview: (Said 1978, 45)` and keyboard hints.

## 8. Left Drawer (Post-M1b / M4)
- **Position:** Always on the **left** (`260px` default, resizable `220px–360px`).
- **Tabs:** Strictly two horizontal tabs inside the drawer: **`Outline`** (soon after M1b) and **`Library`** (M4). **No `Files` tab.**
- **Library list:** Multi-script records (English LTR; Hebrew and Arabic Naskh right-aligned to match script direction), search input, completeness indicators, hidden citekeys, and an import dialog for files: RIS in M4, BibTeX and DOI lookup in M8.

## 9. Right Inspector (M5L / M7 / M8)
- **Position:** Always on the **right** (`296px` default, resizable `264px–340px`).
- **Tabs (4):**
  - **`Text` (M5L):** Font, size, line spacing, **Alignment** (Start / Center / End / Justified), paragraph direction, before/after spacing.
  - **`Styles` (M5L):** Scholarly paragraph styles + `Update style to match selection`.
  - **`Page Setup` (M7):** Paper size, orientation, logical `Inside (Binding)` / `Outside` margins, page numbers. No `RTL Mirrored Layout` option.
  - **`Cited` (M8):** Live list of references cited in the current document, citation counts, jump-to-citation, and the citation style (M9).

## 10. Split Live Typst PDF Preview & R Code Trust (M2b)
- **Typst Preview:** Docks on the right half (`42%–50%` width), framing crisp white rendered PDF pages on a neutral backdrop.
- **R Trust Banner:** Inline amber banner directly beneath the toolbar (never a modal): `This document contains R code. Run it?` with `Run code`, `Don't run`, and `Details`.
- **Document-Level R Switch:** Single toolbar pill (`Not yet trusted` -> `R on`) shown **only when the document contains code**. Zero per-cell `Silence` switches.

## 11. Slash Menu (M5) & Reference Record Editor (M8/M9)
- **Slash Menu (`/`):** Non-modal floating menu at paragraph start for inserting `Heading 1`, `Heading 2`, `Quote`, `Callout`, `Table`, `Footnote`, `Citation`, `R Code Block`. Replaces the legacy Block Palette.
- **Reference Record Editor (M8/M9):** Structured form (Type, Author, Title, Year, Publisher, Place, Language, ISBN) with a single completeness badge (e.g., `2 fields missing` — never showing `Complete` alongside missing fields).

## 12. Deferred (Later Milestones)
- **Focus Mode**, **Floating Selection Bar**, and **Command Palette (`Ctrl/Cmd+Shift+P`)** are deferred until after M8/M9. **Comments** are removed.
