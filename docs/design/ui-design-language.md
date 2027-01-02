# Quarto Visual Editor — UI Design Language & Human-Interface Guidelines

**Prepared by:** Feature Cartographer (Researcher)  
**Date:** 2027-01-02  
**Target product:** Desktop visual editor for Quarto (Tauri + TypeScript/Tiptap, Typst PDF backend, standard `.qmd` files)  
**Primary audience:** Qualitative and mixed-methods scholars (humanities and social sciences), with day-one Hebrew and Arabic RTL support  
**Alignment baseline:** Extends `docs/design/` (`design-tokens.md`, `typography.md`, `rtl-rules.md`, `component-specs.md`, `wireframes.md`) and `docs/adr/0001-writers-never-need-markdown.md` in `github.com/noamdesu/quarto-visual-editor`. Explicit divergences are flagged in **Section 0**.

---

## 0. Alignment & Divergences from Existing `docs/design/`

This report **preserves and extends** the strong foundation already established in `docs/design/design-tokens.md` (v1.0.0, warm paper-first light/dark palette), `docs/design/typography.md` (bundled Noto Serif / Noto Serif Hebrew / Noto Naskh Arabic prose fonts + IBM Plex Sans / Inter UI stack), and `docs/design/rtl-rules.md` (first-strong per-paragraph detection, logical CSS properties, `<bdi>` citation chip isolation, physical-key shortcuts).

It flags **four concrete divergences/extensions** for Project Lead and Design Clerk to reconcile:

1. **Workspace layout replaces `docs/design/wireframes.md` & `docs/design/component-specs.md`:** The current `wireframes.md` shows a left "Block Palette" (drag-and-drop Code blocks, Markdown, Callouts, Figures) and `[source | preview tabs]` on the canvas. That pattern conflicts with **ADR-0001 ("Writers never need Markdown", approved 2027-01-02)** and scholarly drafting ergonomics. This report replaces the Block Palette with a collapsible **inline-start Navigation/Library drawer** (Outline, Files, Reference Library), a tab-free **Writing Canvas**, and a contextual **inline-end Inspector drawer** (Styles, Paragraph, Page Setup, Typst Preview). Source view stays an opt-in command (`Cmd/Ctrl+Shift+M`), not a canvas tab.
2. **WCAG 2.2 AA contrast fix in `docs/design/design-tokens.md` (Light `--color-text-muted`):** Auditing the existing hex values shows Light `--color-text-muted` (`#7E7B72`) achieves only **4.02:1** on `--color-bg-canvas` (`#FAF9F6`) and **3.78:1** on `--color-bg-sidebar` (`#F3F2EE`), failing WCAG 2.2 AA normal-text contrast (4.5:1) for 12 px picker metadata and status-bar labels. We recommend darkening it to **`#6B6860`** (**5.28:1** on canvas, **4.97:1** on sidebar, **5.56:1** on surface).
3. **New `--color-border-input` token for WCAG 2.2 SC 1.4.11 (Non-text Contrast):** Existing Light `--color-border-strong` (`#BCB8AC`) is only **1.88:1** on `#FAF9F6`, below the 3.0:1 minimum for form input boundaries in Page Setup and Styles controls. We add `--color-border-input` (Light `#8A877E`, **3.41:1** on canvas / **3.21:1** on sidebar; Dark `#6F6D65`, **3.33:1** on canvas / **3.08:1** on surface).
4. **Citation trigger reconciliation (`[[` / `\\` vs. `@`):** The project brief mentions an `@` citation trigger, while **ADR-0001** locks **`[[`** and **`\\`** as the primary non-Markdown triggers (because `@` requires Shift on English/Hebrew/Arabic keyboards and collides with email addresses, and `[` requires Shift on Arabic keyboards whereas `\\` requires none on all three layouts), while keeping `[@` and `Ctrl/Cmd+Shift+F8` working as secondary triggers. The guidelines below follow ADR-0001 as authoritative.

---

## 1. Competitive UI & Visual Design Survey

Surveyed 16 tools across four categories using official documentation, design guidelines, and primary release notes (see Section 6 for URLs). Items marked *Unverified* were not confirmed in primary documentation.

### 1.1 Compact Cross-Tool Survey Matrix

| Tool | Layout & Chrome Density | Toolbar / Slash / Command Palette | Typography & Reading Measure | Colour & Theme System | Styles & Paragraph Formatting | Inline Citation & Popover Pattern | Side Panels | Focus Modes | RTL (Hebrew / Arabic) |
|---|---|---|---|---|---|---|---|---|---|
| **Typora** | Ultra-minimal single-pane WYSIWYG; chrome hides until hovered. | No persistent toolbar; menus, markdown autoformat, shortcuts. | CSS-theme controlled; default centered prose column (~60–75 ch). | Theme CSS gallery (GitHub, Newsprint, Night, community). | Headings/lists/quotes via shortcuts; no Word-like Page Setup UI. | None native (plain `[@key]` text). | Collapsible left Outline + File Tree. | Focus Mode (dims other paragraphs/sentences) + Typewriter Mode. | Partial/buggy bidi in mixed-script lines (known Electron/CodeMirror issues). |
| **Obsidian** | Modular multi-pane workspace; low-to-medium chrome depending on plugins. | No default formatting bar; Command Palette (`Cmd/Ctrl+P`), slash via core plugin, markdown shortcuts. | Readable Line Length toggle (~700 px centered column); custom CSS fonts. | Light/Dark + rich community theme CSS variables. | Markdown headings/callouts; no native print Page Setup UI. | Community plugins (Citations, Pandoc Reference List) via `@` or modal; no inline locator field. | Collapsible left/right docks (Files, Outline, Backlinks, Graph). | Community plugins for Focus/Typewriter; native ribbon collapse. | Partial: RTL plugin/CSS required; mixed-script cursor/punctuation bugs persist. |
| **iA Writer** | Minimalist 1–3 pane; chrome fades on typing. | No formatting ribbon; clean keyboard shortcuts + subtle bottom/top bar. | Signature bespoke typefaces (Mono, Duo, Quattro); explicit Line Length setting (~60–66 ch). | Crisp Light & Dark paper/ink themes; minimal colour. | Minimal markdown structure; styled on export via Templates. | None native. | Collapsible Library & Preview split pane. | First-class Focus Mode (Sentence / Paragraph) + Typewriter scrolling. | Basic OS-level RTL text input; UI mirroring & scholarly mixed-script RTL unverified. |
| **Bear (v2)** | Calm 3-pane (Tags, Notes List, Editor); hides markdown syntax inline. | No top ribbon; subtle bottom/floating `BIU` style bar + shortcuts. | Bear Sans / custom fonts; configurable line width and line height. | Curated high-craft Light & Dark palettes (Dieci, Warm, Nord, etc.). | Headings, tables, footnotes, callouts; no print Page Setup. | None native. | Collapsible 3-pane sidebar + floating ToC / Backlinks popover. | Editor-only single-pane collapse. | Native Apple text engine RTL support for Hebrew/Arabic prose; full UI mirroring unverified. |
| **Zettlr** | Academic 3-pane (File Manager, Editor, Right Sidebar); medium chrome. | Single-row compact top toolbar + shortcuts + markdown autoformat. | Configurable serif/sans prose; adjustable editor width. | Built-in Light/Dark themes (Frankfurt, Berlin, Bordeaux, etc.) + custom CSS. | Markdown + Pandoc YAML; no visual Word-like Page Setup inspector. | Native `@` autocomplete popover from CSL-JSON/BibTeX; inserts `@key`, locator typed manually after. | Left File/Project tree; Right Sidebar with ToC, **References (live bibliography)**, Related Files. | Distraction-free mode (hides toolbars/sidebars) + Typewriter mode. | Historically weak (Issue #4596); community Arabic RTL PR (#6004) in progress. |
| **MarkText** | Clean Typora-like WYSIWYG single pane; low chrome. | No permanent toolbar; `@` / `/` quick-insert paragraph menu + floating inline format bar. | Centered readable prose column; clean default sans/serif. | 6 built-in Light & Dark themes (Cadmium, Dark, Graphite, Material Dark, One Dark, Ulysses). | Markdown blocks only; no Page Setup or named styles. | None native. | Collapsible left File Tree + Outline. | Source, Typewriter, and Focus Modes built in. | Weak/unverified for mixed Hebrew/Arabic scholarly bidi. |
| **Microsoft Word** | High-density Ribbon + Ruler + Status Bar; WYSIWYG paginated canvas. | Multi-tab Ribbon (or Simplified single-row Ribbon) + floating mini-toolbar on selection + Tell Me search. | Paginated A4/Letter canvas; any system font; measure equals page margins. | Fluent UI Light, Dark Gray, Black (with optional dark page), Colorful. | Full named Styles gallery, Paragraph dialog, Layout tab (margins, columns, breaks, orientation). | Zotero/Mendeley/EndNote plugins open a **modal dialog** (Zotero Quick Format red bar) outside the text flow. | Left Navigation Pane (Headings/Pages); right Editor/Styles/Comments panes. | Focus Mode (hides Ribbon, Quick Access, Status Bar). | Strongest RTL: paragraph direction buttons, mirrored UI, Hebrew/Arabic shaping, Kashida justification. |
| **Google Docs** | Medium chrome: menu bar + single-row toolbar + paginated or Pageless canvas. | Single-row toolbar + **`@` Smart Chips / Insert menu** + `Alt+/` tool search. | Paginated or Pageless (configurable text width); web fonts. | Light default (dark mode web extension/mobile). | Style dropdown + Paragraph spacing/indent menus + Page Setup dialog. | Built-in Citations right sidebar (modal-like form) or Zotero plugin modal. | Collapsible left Document Outline / Tabs; right Comments / Citations sidebar. | Full-screen (hides menus/toolbar) + Pageless mode. | Good RTL controls (paragraph direction buttons when enabled), though mixed-script tables/footnotes have edge cases. |
| **LibreOffice Writer** | High-density classic menus/toolbars or Tabbed (Ribbon-like) UI + paginated canvas. | Classic dual toolbars or Tabbed UI + Sidebar decks; no slash menu. | Paginated A4/Letter canvas; system fonts. | System Light/Dark + customizable icon themes (Colibre, Breeze, Sukapura). | Deepest **Sidebar Styles & Page decks** (Paragraph, Character, Page, Frame styles). | Zotero plugin opens a modal Quick Format dialog. | Right **Sidebar with 9 decks** (Properties, Styles, Page, Navigator, Style Inspector, etc.). | Full-screen mode (hides chrome, keeps canvas). | Strong RTL/CTL support (Hebrew/Arabic shaping, RTL page/margin controls, UI mirroring). |
| **Apple Pages** | Low-to-medium chrome; clean single-row top toolbar + paginated canvas. | Minimal top toolbar (Insert, Zoom, View, Share) + **Format / Document Inspector** on right. | Paginated canvas; crisp macOS typography. | Clean native macOS Light & Dark chrome over white paper. | **Context-sensitive right Inspector** (Style, Layout, More; Document Margins/Size/Headers) — high power, low clutter. | EndNote/BibDesk plugin modal dialogs. | Left Page Thumbnails / ToC; Right Format & Document Inspector. | Hide Inspector & Toolbar for clean paper view. | Strong native macOS/CoreText bidirectional Hebrew & Arabic editing and mirrored UI. |
| **Notion** | Minimalist block canvas; chrome appears on hover. | No permanent toolbar; **`/` slash command menu**, floating selection bar, `Cmd/Ctrl+K` Quick Find. | Clean sans, serif, or mono; toggleable narrow (~708 px) or Full Width. | Clean Light & Dark; subtle neutral grays + muted semantic callout tints. | Basic block types & callouts; no academic Page Setup, margins, or named print styles. | None native (`@` mentions pages/people/dates, not scholarly CSL citations). | Collapsible left Workspace Sidebar; right Comments / Page Details / ToC. | Sidebar collapse; no dedicated Focus/Typewriter dimming. | Native Hebrew & Arabic RTL with full UI mirroring and per-block direction shipped Jan 2026. |
| **Craft** | Polished native-feeling block editor; low chrome. | Floating selection bar + `/` slash menu + right Inspector panel. | Refined editorial typography (sans/serif/rounded); centered card/document column. | Warm, tasteful Light & Dark themes + per-document style palettes. | Document-level styling + right-side Style/Format sidebar; no print Page Setup or CSL. | None native. | Customizable left Navigation Sidebar; contextual right Format/Insert Inspector. | Collapsible sidebars; clean focus view. | Limited/unverified for full scholarly Hebrew/Arabic RTL & UI mirroring. |
| **Ulysses** | Clean 3-pane (Library, Sheet List, Editor); low chrome. | No toolbar; markdown-xl shortcuts + markup bar on demand. | Clean reading column (~65–75 ch); customizable editor fonts & spacing. | Curated Light & Dark themes; separation of writing theme from Export Style. | Structure only in editor; typography & page layout defined in separate Export Styles. | None native. | Collapsible 3-pane Library & Sheets + right Dashboard (Goals, Outline, Notes, Attachments). | Full-screen + Typewriter Mode (Highlight Line/Sentence/Paragraph, Fixed Scroll). | Weak: RTL Hebrew/Arabic long requested (developer confirmed under consideration, not full scholarly bidi). |
| **Scrivener** | Dense 3-pane manuscript workbench (Binder, Editor, Inspector). | Classic formatting bar + customizable toolbar + Format Inspector. | Flexible fixed-width editor or Live Typst PDF Preview; user-chosen fonts. | Light & Dark desktop themes; customizable Composition Mode backdrop. | Named Styles + complex Compile dialog for print layout. | External ref manager placeholders (`{Said, 1978}`) resolved on compile; no inline CSL picker. | Left Binder; Right multi-tab Inspector (Synopsis, Notes, Bookmarks, Footnotes/Comments). | Dedicated **Composition Mode** (full-screen paper on dimmed backdrop, Line/Sentence/Paragraph Focus, pop-up Inspector). | Partial: macOS version inherits Cocoa RTL text, but Windows/Compile RTL and mixed bidi have known limitations. |
| **RStudio Visual Mode** | Dense IDE (4-pane layout); editor sits inside IDE chrome. | Single-row formatting toolbar + `/` catch-all insert menu + `@` citation trigger + Command Palette. | Fixed-width prose column inside IDE pane; inherits IDE/editor font. | IDE themes (Textmate, Tomorrow Night, etc.) — code-IDE aesthetic, not paper-first. | Basic headings/lists/footnotes; paragraph alignment & Page Setup **unsupported visually** (requires raw YAML). | `@` opens inline suggestion list (Zotero/DOI/BibTeX), OR `Cmd/Ctrl+Shift+F8` modal; **no inline locator input** (must type `, p. 45` manually in prose/chip). | IDE Outline pane; no dedicated reference library manager. | None (can only maximize editor pane). | **Broken/unsupported:** No RTL support since 2018 feature request; bidi cursor/punctuation issues. |
| **Positron Visual Mode** | VS Code-based IDE chrome; Quarto extension provides visual editor. | Quarto visual toolbar + `/` menu + VS Code Command Palette (`Cmd/Ctrl+Shift+P`). | Inherits VS Code / Quarto visual webview styling; medium density. | VS Code Light/Dark themes (developer-centric). | Same Quarto visual surface limits as RStudio; print layout requires YAML. | Same Quarto visual `@` / Insert Citation flow as RStudio; no inline locator field. | VS Code Explorer, Outline, Quarto Preview pane. | VS Code Zen Mode (hides IDE chrome). | Inherits Chromium/VS Code webview quirks; no scholarly RTL paragraph/Typst controls. |

### 1.2 Key Cross-Cutting Insights per Dimension

1. **Layout & Chrome Density:** The clearest divide is between **Ribbon word processors** (Word, LibreOffice — high discoverability, high visual noise) and **Minimalist markdown/notes apps** (Typora, iA Writer, Notion, Bear — serene drafting, weak print/layout discoverability). **Apple Pages** and **Craft** bridge this best: a single-row calm top bar paired with a collapsible, context-sensitive **right-hand Inspector** that stays hidden during drafting and reveals full layout power on demand.
2. **Toolbar vs. Slash Menu vs. Command Palette:** Scholars split across two habits: mouse/Word-trained users reach for a visible formatting bar and Style picker; keyboard-first writers use markdown autoformat, `/` slash commands (Notion, Craft, RStudio), and a `Cmd/Ctrl+K` / `Cmd/Ctrl+P` command palette (Obsidian, Notion, Positron). Supporting **all three** without letting the toolbar bloat past one calm row is the sweet spot.
3. **Typography & Reading Measure:** Every beloved long-form writing app (iA Writer, Bear 2, Typora, Ulysses, Notion narrow mode) centers prose at **60–70 characters per line (~660–720 px)** with generous margins and a **1.6–1.85 line height** (even taller for Arabic Naskh due to vertical ligatures and diacritics). Word's default paginated A4 view forces visual clutter from page breaks during drafting; Google Docs' **Pageless vs. Pages** toggle and Scrivener's **Live Typst PDF Preview** toggle show how to offer both without compromising drafting calm.
4. **Colour & Theme Systems:** Developer IDEs (RStudio, Positron) use cool grays and syntax-highlighting accents that feel harsh during 4-hour reading/writing sessions. Scholarly and editorial apps (Bear, iA Writer, Ulysses, Typora Newsprint) favor **warm off-white paper** (`#FAF9F6`) and **charcoal ink** (`#1E1D1A`) in Light mode, and **warm obsidian** (`#1B1B19`) with **parchment off-white** (`#EDEBE6`) in Dark mode — exactly the direction already established in `docs/design/design-tokens.md`.
5. **Surfacing Styles & Paragraph Formatting:** LibreOffice's **Sidebar Styles/Page decks** and Apple Pages' **Format / Document Inspector** prove that Word-level controls (alignment, line spacing, before/after spacing, first-line/hanging indent, margins, paper size, orientation, page numbers, RTL document bidirectionality (English-only LTR UI)) do not require a multi-tab Ribbon. Grouping them into an inspectable right-hand drawer keeps the canvas serene while meeting Noam's goal that *"a scholar should never feel the editor lacks a control they'd reach for in Word."*
6. **Inline Citation & Popover Patterns:** Every surveyed tool fails at least one part of the scholarly citation loop: Word/LibreOffice/Pages use **interruptive modals**; RStudio/Positron/Zettlr have inline `@` autocompletion, but **none** let the writer type a locator (`45`, `ch. 3`) inside the same inline flow without dropping out of the popover to edit raw syntax. Google Docs' `@` Smart Chips and Notion's inline `@` popover prove that a caret-anchored, keyboard-driven floating popover with an inline secondary field is fast, non-modal, and intuitive.
7. **Side Panels (Outline, Library, Preview):** Zettlr's live **References sidebar** (showing formatted bibliography entries for everything cited in the current document) and Scrivener/Ulysses's collapsible **3-pane architecture** are standout academic patterns. For Quarto/Typst, the **Live Typst PDF Preview** belongs in a toggleable split pane (inline-end) that shares the slot with the Inspector or docks beside it on wide displays (≥ 1440 px).
8. **Focus Modes:** iA Writer, Typora, Ulysses, and Scrivener converge on two complementary aids: **Focus Mode** (dimming all text except the active sentence or paragraph) and **Typewriter Mode** (keeping the active line vertically centered), plus a single shortcut (`F11` / `Cmd+Shift+F`) to collapse all chrome.
9. **RTL Mirroring for Hebrew & Arabic:** Only **Word**, **LibreOffice**, **Apple Pages**, **Google Docs** (partially), and **Notion** (since Jan 2026) treat RTL as a first-class citizen. Every Markdown/Quarto IDE surveyed (Typora, Obsidian, Zettlr, MarkText, RStudio, Positron) treats RTL as an afterthought or breaks on mixed-script citations. Designing day-one CSS logical properties and per-paragraph bidi isolation is a major differentiator.

---

## 2. Three Candidate Design Directions

### Direction A — "Scholarly Paper & Inspector" *(Recommended)*
- **Reference apps:** **Apple Pages** (calm single-row toolbar + contextual Format/Document Inspector), **iA Writer** (generous `66ch` warm-paper reading measure + Sentence/Paragraph Focus Mode), **Bear 2** (hidden markup, refined editorial typography), **Zettlr** (inline citation autocomplete + live document References sidebar).
- **Rationale:** Balances serene long-form drafting with instant access to Word-level layout controls. The default view is a warm off-white paper canvas (`#FAF9F6`) framed by a single-row top toolbar (12–14 high-frequency actions, including a Style dropdown, paragraph direction toggle, and Inspector toggles) and a whisper-quiet status bar. Both side drawers — **inline-start** (Document Outline, Project Files, and Reference Library) and **inline-end** (contextual Inspector with tabs for *Text & Paragraph*, *Styles*, *Page Setup*, and *Cited References*, plus optional split *Typst PDF Preview*) — collapse completely with one shortcut so the scholar writes on an uncluttered sheet and summons full Word-level formatting only when needed.

### Direction B — "Minimalist Markdown Canvas"
- **Reference apps:** **Typora** (chromeless WYSIWYG writing surface), **Notion** (`/` slash menu, hover block handles, zero permanent toolbar), **Obsidian** (Command Palette `Cmd/Ctrl+P`, plugin-style docks), **Craft** (floating text-selection formatting bar).
- **Rationale:** Eliminates the top formatting toolbar altogether in favor of a pure writing canvas where formatting happens through keyboard shortcuts, a `/` slash insert menu, and a floating selection popover. Page Setup, paragraph spacing, and named Styles are tucked into a command palette or slide-over sheet rather than persistent controls. While this achieves the lowest visual density during pure drafting, it hides paragraph alignment, line spacing, margin controls, and RTL direction toggles from scholars accustomed to Word or LibreOffice, creating discoverability friction during thesis formatting and journal submission.

### Direction C — "Academic Studio"
- **Reference apps:** **Scrivener** (persistent 3-pane Binder + Editor + Inspector + full-screen Composition Mode), **Ulysses** (3-pane Library/Sheets/Editor), **LibreOffice Writer** (multi-deck Sidebar for Styles, Page, and Navigator), **RStudio/Positron Visual Mode** (docked outline and integrated live preview).
- **Rationale:** Treats the application as an always-open scholarly workbench where the left pane (Project Files, Outline, Reference Library), center manuscript canvas, and right multi-deck Inspector (Styles, Paragraph, Page Setup, Live Typst Preview) remain visible simultaneously by default, with a dedicated full-screen Composition Mode for distraction-free drafting. This maximizes feature discoverability and suits multi-chapter dissertations with heavy reference management, but its higher baseline chrome density feels heavier than a modern notes app on 13–14 inch laptop screens and risks echoing the IDE clutter that drove scholars away from RStudio.

---

## 3. Recommended Direction & Why It Fits Qualitative / Mixed-Methods Scholars

**Recommendation: Direction A — "Scholarly Paper & Inspector".**

1. **Resolves the core product tension:** Qualitative and mixed-methods scholars alternate between two very different modes — **deep interpretive drafting** (close reading, quoting, weaving Hebrew/Arabic primary sources with English secondary literature, inserting dozens of page-specific citations per hour) and **strict submission formatting** (university thesis margins, double-spaced body with single-spaced block quotes, Chicago footnotes, hanging-indent bibliographies, RTL mirrored layouts). Direction A gives them iA Writer/Bear calm in drafting mode and Apple Pages/LibreOffice clarity in layout mode, without forcing Word's multi-tab Ribbon onto the canvas.
2. **Honors ADR-0001 ("Writers never need Markdown"):** A clean single-row toolbar + contextual Inspector + `/` slash menu + `[[` / `\\` inline citation popover means a historian or sociologist never has to know what YAML front matter, fenced divs, or Pandoc `[@key, p. 45]` syntax look like — even though every control writes clean, standard `.qmd` underneath.
3. **Fits 13–15" academic laptops and RTL seamlessly:** Because the inline-start and inline-end drawers are independently collapsible and auto-collapse whenever the prose column would drop below `58ch`, the editor stays comfortable on a MacBook Air or Linux ThinkPad and mirrors cleanly with CSS logical properties (`inline-start` / `inline-end`) when switching between English, Hebrew, and Arabic documents.
4. **Builds directly on Design Clerk's existing work:** Direction A preserves 100% of `docs/design/typography.md` and `docs/design/rtl-rules.md` and 98% of `docs/design/design-tokens.md`, focusing Design Clerk's next sprint on replacing the outdated `wireframes.md` and `component-specs.md` rather than redoing tokens.

---

## 4. Concrete Human-Interface Guidelines (Approved — Direction A)

Direction A (**"Scholarly Paper & Inspector"**) is approved. The palette, serif prose, calm single-row toolbar, and centred `~66ch` prose column are locked. Where any mockup image conflicts with these written rules, **the written rules win**.

### 4.1 Spacing Scale & Layout Geometry
Preserve the **4 px base grid** from `docs/design/design-tokens.md`:

| Token | Value | Primary UI Application |
|---|---|---|
| `--space-1` | `4px` | Tight icon-to-label gap, inline chip padding-block, micro badges |
| `--space-2` | `8px` | Toolbar button gap, compact list item vertical padding, popover internal gaps |
| `--space-3` | `12px` | Drawer section padding, form field vertical gap, card padding |
| `--space-4` | `16px` | Panel horizontal padding, dialog padding, section dividers |
| `--space-6` | `24px` | Inspector group separation, document header bottom margin |
| `--space-8` | `32px` | Top canvas breathing room, major panel gutters |
| `--space-12` | `48px` | Minimum inline canvas padding on desktop (left/right of prose column) |
| `--space-16` | `64px` | Bottom canvas scroll-past cushion (typewriter comfort) |

**Window & Panel Geometry (English-only LTR App Shell — Never Mirrored):**
- **System Menu Bar:** Native OS menu bar holds File commands (`New`, `Open`, `Save`, `Export`), `Undo`, and `Redo`. These do **not** appear in the in-app toolbar.
- **Top Toolbar height:** `44px` (single row; `40px` compact option). Starts at the **left** and never mirrors. No app name, no logo, no Share/AI/cloud/account/comment/Zotero buttons, and no drawer or source/preview tabs in the toolbar.
- **Left Drawer (`Outline` and `Library` only — no `Files` tab):** `260px` default (resizable `220px–360px`). Always on the **left**. Arrives after M1b (Outline and word count come soon after M1b; Library arrives in M4).
- **Writing Canvas (Continuous Paper only — no Page View):** Centered `66ch` ideal measure (`720px` max); minimum `58ch` before side drawers auto-collapse on narrow viewports (`< 1100px`). **Page View and the Continuous/Page toggle are removed:** only Typst knows where pages break, and the live PDF preview shows paginated pages.
- **Right Inspector Drawer (`Text` / `Styles` / `Page Setup` / `Cited`):** `296px` default (resizable `264px–340px`). Always on the **right**. Arrives in M5L/M7/M8.
- **Optional Split Live Typst PDF Preview:** `42%–50%` of remaining canvas width on displays `>= 1280px`; replaces Inspector or docks alongside on `>= 1520px`. Shows real Typst-paginated pages.
- **Status Bar height (post-M1b):** `28px` (word count, active paragraph direction, active CSL style, Typst render status). Quiet, non-distracting.

### 4.2 Type Pairings (Hebrew, Arabic, Persian, and Latin)
All recommended fonts are **freely licensed under SIL Open Font License (OFL) 1.1**, allowing bundling inside Tauri (`src-tauri/resources/fonts/`) for 1:1 WYSIWYG parity with Typst PDF output.

| Role | Script Coverage | Recommended Family | License | Line Height & Optical Notes |
|---|---|---|---|---|
| **Default Prose (Bundled)** | Hebrew (full nikud & cantillation) | **Noto Serif Hebrew** (400, 700) | SIL OFL 1.1 | `1.75` at `17px`; matches Typst PDF output cleanly. |
| **Default Prose (Bundled)** | Arabic & Persian (Naskh, tashkeel) | **Noto Naskh Arabic** (400, 700) | SIL OFL 1.1 | `1.85` at `17px`; apply `size-adjust: 105%` if WebKitGTK optical testing shows smaller x-height beside Latin/Hebrew. |
| **Default Prose (Bundled)** | Latin, Greek, Cyrillic, Western numerals | **Noto Serif** (400, 400i, 700, 700i) | SIL OFL 1.1 | `1.65` at `17px`; harmonized stroke contrast & shared numerals with Noto Hebrew/Arabic. |
| **Optional Prose Alt (Hebrew)** | Hebrew (classic Israeli academic serif) | **Frank Ruhl Libre** (400, 500, 700) | SIL OFL 1.1 | `1.75`; pairs with **Source Serif 4** or **Noto Serif** for Latin. |
| **Optional Prose Alt (Arabic)** | Classical Arabic Naskh (Middle Eastern Studies) | **Amiri** (400, 400i, 700, 700i) | SIL OFL 1.1 | `1.90` (required for tall vertical ligatures and tashkeel). |
| **Optional Prose Alt (Latin)** | Extended Latin | **Source Serif 4** (400, 400i, 600, 700) | SIL OFL 1.1 | `1.65`; refined editorial book proportions. |
| **UI Chrome (Bundled)** | English LTR UI + multi-script library labels | **Inter**, **IBM Plex Sans Hebrew**, **IBM Plex Sans Arabic** (400, 500, 600) | SIL OFL 1.1 | Use `font-variant-numeric: tabular-nums` for years, page numbers, and margin inputs. |
| **Monospace (Bundled)** | R code cells & `Show source` blocks | **JetBrains Mono** (400, 500) | SIL OFL 1.1 | `1.55` at `13.5px`; always `dir="ltr"`. |

### 4.3 Colour Tokens (Light & Dark, WCAG 2.2 AA Verified)
Extends `docs/design/design-tokens.md` (v1.0.0) with verified WCAG 2.2 AA fixes. All normal-text pairs meet **>= 4.5:1**; all non-text UI input borders and focus rings meet **>= 3.0:1** (SC 1.4.11).

**Dark-popover muted text fix (2027-01-02):** In round 1, `--color-text-muted` in dark mode (`#86837A`) scored only **4.21:1** on dark popovers/surfaces (`#22221F`), failing WCAG AA. Lightening dark `--color-text-muted` to **`#928F86`** preserves the warm stone hue while passing AA on every dark background:
- `#928F86` on `#22221F` (`--color-bg-surface`, dark popovers & cards): **4.93:1** (AA Pass)
- `#928F86` on `#282825` (`--color-bg-elevated`): **4.57:1** (AA Pass)
- `#928F86` on `#1B1B19` (`--color-bg-canvas`): **5.34:1** (AA Pass)
- `#928F86` on `#171715` (`--color-bg-sidebar`): **5.55:1** (AA Pass)

| Token | Light | Dark | Verified Contrast (Light / Dark) |
|---|---|---|---|
| `--color-bg-canvas` | `#FAF9F6` | `#1B1B19` | Warm archival paper / warm charcoal (never a cream sheet in dark mode) |
| `--color-bg-surface` | `#FFFFFF` | `#22221F` | Popovers, inputs, elevated cards |
| `--color-bg-sidebar` | `#F3F2EE` | `#171715` | Left drawer & right Inspector |
| `--color-bg-hover` | `#ECEAE3` | `#2F2F2B` | Hover state on buttons & rows |
| `--color-bg-active` | `#E4E1D8` | `#383732` | Pressed / active toolbar toggle |
| `--color-border-subtle` | `#E7E5DE` | `#2C2C28` | Hairline dividers (decorative) |
| `--color-border-default` | `#D8D5CC` | `#3A3934` | Panel edges, card borders |
| `--color-border-input` | `#8A877E` | `#6F6D65` | **3.41:1** on canvas / **3.08:1** on dark surface (SC 1.4.11 >= 3:1) |
| `--color-text-primary` | `#1E1D1A` | `#EDEBE6` | **16.01:1** / **14.48:1** on canvas (AAA) |
| `--color-text-secondary` | `#57554E` | `#B4B1A8` | **7.09:1** / **8.05:1** on canvas (AAA) |
| **`--color-text-muted` *(updated)*** | `#6B6860` | **`#928F86`** | **5.28:1** on canvas (**4.97:1** sidebar) / **4.93:1** on `#22221F` surface, **5.34:1** on canvas (AA) |
| `--color-accent` | `#3B5B8A` | `#7EA6DE` | **6.54:1** / **6.90:1** on canvas |
| `--color-accent-subtle` | `#EDF2F8` | `#222D3D` | Accent text on subtle: **6.12:1** / **5.56:1** (AA) |
| `--color-chip-bg` / `--color-chip-text` | `#EEF2F7` / `#233B5E` | `#242E3D` / `#D5E4FA` | **10.05:1** / **10.64:1** (AAA) |
| `--color-chip-invalid-bg` / `-text` | `#FDF2F2` / `#9B2C2C` | `#3A2222` / `#F5B8B8` | **6.87:1** / **8.68:1** (AA/AAA) |
| `--color-semantic-success` | `#256D3B` | `#68C483` | **5.99:1** / **8.06:1** on canvas |
| `--color-semantic-warning` | `#945E0B` | `#E8B356` | **5.16:1** / **9.05:1** on canvas |
| `--color-semantic-danger` | `#A82828` | `#E87A7A` | **6.65:1** / **6.16:1** on canvas |
| `--color-focus-ring` | `#3B5B8A` | `#7EA6DE` | `2px solid`, `2px offset` (**6.54:1** / **6.90:1**) |

### 4.4 Iconography
- **Library:** **Lucide Icons** (the plain `lucide` SVGs, ISC License; the app doesn't use React, `24×24` viewBox).
- **Stroke & sizing:** `1.75px` stroke weight at `16px` (inline controls, popovers, status bar), `18px` (toolbar), `20px` (drawer tabs). Never mix filled and outline icons in the same toolbar group.
- **Accessible targets:** Minimum `32×32px` hit target for desktop toolbar buttons, with tooltips showing label + platform-aware shortcut.

### 4.5 Toolbar, Source View, Code Trust, Shortcuts, and Panel Rules

#### Single-Row Top Toolbar (`44px`)
Toolbar groups appear **strictly in this order**, left-to-right, separated by `1px` `--color-border-subtle` hairlines:
1. **(a) Drawer button** *(post-M1b; toggles Left Drawer)*
2. **(b) Style list:** `Normal text`, `Heading 1`–`Heading 6`
3. **(c) Inline formatting:** `Bold`, `Italic`, `Strikeout`, `Inline code`, `Link` *(NO Underline button)*
4. **(d) Block structure:** `Bulleted list`, `Numbered list`, `Quote`
5. **(e) Paragraph direction:** three-way control — `Auto` / `Right-to-left` / `Left-to-right`
6. **(f) Later milestones:** `Footnote`, `Cite`, and at the far right end `Preview` and `Inspector` (plus the document-level `R on` / `Not yet trusted` pill **only when the document contains code**)

**Explicit exclusions from the toolbar:**
- **No Underline button.**
- **No Alignment buttons** (alignment belongs in `Inspector → Text`).
- **No File commands, Undo, or Redo** (these live in the system menu bar).
- **No app name/logo, Share, AI, cloud, account, comment, or Zotero buttons.**
- **No tabs in the toolbar** (neither drawer tabs nor source/preview tabs).
- **No Page View or Continuous/Page toggle.**

#### Keyboard Shortcuts (Bound by Physical `KeyboardEvent.code`)
All shortcuts bind to physical keys so they work identically on English, Hebrew, and Arabic keyboard layouts:

| Action | Shortcut | Physical Key | Notes |
|---|---|---|---|
| Bold / Italic / Strikeout | `Ctrl/Cmd+B` / `I` / `Shift+X` | `KeyB`, `KeyI`, `KeyX` | Standard formatting |
| Insert / Edit Link | `Ctrl/Cmd+K` | `KeyK` | Opens inline link popover beside selection (no modal) |
| Insert Citation | `Ctrl/Cmd+Shift+F8` (also `[[`, `\\`, `[@`) | `F8` | Non-modal inline citation popover |
| Toggle Source View | `Ctrl/Cmd+Shift+F4` | `F4` | The whole document's source (CORE-04, M3). A single block has its own `Show source` button, from M1b |
| Command Palette *(later milestone)* | **`Ctrl/Cmd+Shift+P`** | `KeyP` | **Chosen because `Ctrl/Cmd+K` is now reserved for Links.** Does not clash with `F8` (Citations), `F4` (Source view), or standard OS/app menu shortcuts (`Ctrl/Cmd+P` is Print, Page Setup lives in the Inspector, and Tauri has no browser Private Window). Familiar to researchers using VS Code, Positron, and Obsidian. |

#### Markdown Never Appears on Screen (Except `Show source`)
- Writers never see raw Markdown syntax (`#`, `**`, `---`, backtick fences, pipe tables, or YAML frontmatter) in normal editing.
- **Document Settings Card (M1b):** Rendered at the top of the canvas with read-only `Title`, `Language`, `Direction` (`Auto / Right-to-left / Left-to-right`), and a quiet `Show source` button. No raw YAML visible. `Language` offers Hebrew, Arabic and English. It says `Not set` when the document sets none, and names any other language that is set, such as French, without changing it.
- **Locked Blocks (M1b):** Tables, callouts, images with captions, equations, and code cells render formatted, each with a label that says what it is (e.g., `Table: can't be edited here yet`) and a `Show source` button. A padlock alone is not enough. Clicking `Show source` expands the block's raw text **in place** in a `dir="ltr"` monospace box, where it can be edited, with a `Hide source` button.
- **Unreadable Blocks (M1b):** Any block the editor cannot parse shows one calm, neutral (non-red, non-error) card: `This part can't be shown` with a `Show source` button.

#### R Code Trust & Execution (M2b)
- M1b doesn't run code, so it has no pill at all.
- The toolbar status pill (`Not yet trusted` in amber, or `R on` in green) appears **only when the document contains executable code**. Documents with no code show no R pill.
- **One switch per document** turns R execution on or off. There is **no per-cell `Silence` switch**.
- **First-open Trust Banner:** Shown inline directly beneath the toolbar (never a modal dialog). Copy: `This document contains R code. Run it?` with primary button **`Run code`**, secondary button **`Don't run`**, and quiet `Details` link.

#### Drawers, Slash Menu, and Deferred Features
- **Left Drawer (always on the left):** Exactly two tabs — **`Outline`** (arrives soon after M1b, alongside word count) and **`Library`** (M4; multi-script searchable CSL-JSON bibliography with RIS/BibTeX/DOI import and completeness status; citekeys stay hidden). **No `Files` tab.**
- **Right Inspector (always on the right, `296px`):** Four tabs — **`Text`** (font, size, line spacing, **alignment** as Start / Center / End / Justified, spacing, paragraph direction), **`Styles`** (named styles + update to match), **`Page Setup`** (paper size, orientation, logical `Inside (Binding)` / `Outside` margins, page numbers), and **`Cited`** (references cited in the active document, and the citation style). The PDF command belongs to the toolbar and the menu, not to an Inspector tab.
- **Slash Menu (`/`, M5):** Compact non-modal menu at the start of an empty paragraph for inserting headings, quotes, callouts, tables, footnotes, citations, and R code blocks. Replaces the legacy Block Palette.
- **Removed / Deferred:** **Comments are removed.** **Focus Mode**, the **Floating Selection Bar**, and the **Command Palette (`Ctrl/Cmd+Shift+P`)** are deferred to a **later** milestone.

### 4.6 Inline Citation Popover & Chip Behaviour
Follows **ADR-0001** and `docs/design/rtl-rules.md`:
- **Chip format:** Citations always render as **`(Said 1978, 45)`** with **both parentheses inside the chip**, sitting **inline inside the sentence** (never on a line of its own). In Hebrew and Arabic prose, trailing punctuation (period, comma, semicolon) stands directly to the **LEFT** of the chip, with **no punctuation before it**.
- **Triggers:** Primary: `[[` or `\\` (zero-Shift on English, Hebrew, and Arabic keyboards). Secondary: `[@`, `Ctrl/Cmd+Shift+F8`, and the toolbar `Cite` button.
- **Phase 1 — Search-as-you-type:** Non-modal popover (`--z-picker: 60`, width `380px`, max-height `320px`) anchored `6px` below the caret. In LTR paragraphs, align the popover's **left edge** to the caret; in RTL paragraphs, align the popover's **right edge** to the caret. Pressing `Esc` dismisses and restores the literal typed characters.
- **Phase 2 — Inline Locator Entry (On the Document Line):** In M2a a bare number becomes a page (`45` is saved as `p. 45`), and anything else is kept as typed. The rest of CIT-03 comes in M2b.
  - After selecting a source with `Enter` or `Tab`, **the writer keeps typing on the document line inside the chip being made** (e.g., `(Said 1978, 45|)`). **Focus never moves to an input field inside the popover.**
  - Directly beneath the active chip, a compact read-only preview popover shows the live formatted output (`Preview: (Said 1978, 45)`) and a quiet keyboard hint (`Enter to insert`). `; to add source` joins it in M6, with CIT-05.
  - Pressing `Enter` commits the chip and leaves the caret immediately after it in the paragraph's active direction.
- **Invalid / Unresolved Citations:** A citation whose source is missing from the library renders as **`(khalidi1997?)`** in `--color-chip-invalid-*` (because the editor does not know its author or year). Clicking it opens a compact popover: `Reference not found in library`, with `Link or Add Reference` and `Remove citation`.

### 4.7 RTL & Bidirectionality Rules (Document Content Only — No UI Mirroring)
**Core rule:** The app's own interface is **English-only and always left-to-right**. Drawers, tabs, and the toolbar **never mirror** when opening a Hebrew or Arabic document. Only the document's content runs right-to-left.

| Category | Behaviour in Hebrew / Arabic Documents | Concrete Rule |
|---|---|---|
| **App chrome (toolbar, drawers, Inspector, menus)** | **Never mirrors (always LTR)** | Left drawer stays on the left (`Outline` then `Library`). Right Inspector stays on the right. Toolbar starts at the left. Labels stay in English. |
| **Paragraph direction** | **Per-paragraph RTL/LTR** | First-strong character detection sets `dir="rtl"` or `dir="ltr"` per paragraph when set to `Auto`; explicit `Right-to-left` / `Left-to-right` override always wins. |
| **Block quotes** | **RTL bar on the RIGHT** | Vertical quote accent bar renders on the right edge (`border-inline-start`) of RTL quotes and on the left edge of LTR quotes. |
| **Lists (bulleted & numbered)** | **Markers on the RIGHT** | Bullets and numbers sit at the right edge of RTL list items; indentation grows leftward. |
| **Tables** | **Column 1 on the RIGHT** | In RTL tables, the first column starts at the right edge and columns flow right-to-left. |
| **Mixed-script citations & punctuation** | **Bidi-isolated chips; punctuation on LEFT** | Each citation chip inherits the surrounding paragraph's direction while wrapping each inner cite in `<bdi dir="auto">`. In Hebrew/Arabic sentences, punctuation after a chip sits directly to its **left**, with none before it. |
| **Inline popover alignment** | **Right edge aligned to caret in RTL** | In LTR paragraphs, anchor popover's left edge to `caretRect.left`. In RTL paragraphs, anchor popover's **right edge** to `caretRect.right`. |
| **Page Setup margins** | **Logical** | Label binding margins `Inside (Binding)` and `Outside`, mapping cleanly to Quarto/Typst `margin.inside` / `margin.outside`. |
| **Numbers, dates, page ranges** | **Do NOT mirror digits** | Western numerals (`1978`, `45–48`) always read left-to-right. |
| **Code cells, `Show source`, math, URLs, DOIs** | **Always LTR** | Always `dir="ltr"` with `unicode-bidi: isolate`. |
| **Keyboard shortcuts** | **Physical key** | Bind via `KeyboardEvent.code` so `Ctrl/Cmd+B/I/K`, `Ctrl/Cmd+Shift+F4/F8/P` work identically on English, Hebrew, and Arabic keyboards. |

---

## 5. Reference Mockups & Prompts

All milestone-indexed reference mockups, their exact generation prompts (`.txt`), and known visual deviations are maintained in `docs/design/mocks/README.md`. Every image is illustrative; where an image deviates from Section 4 above, **the written rules win**.

## 6. Sources

### Project Repository (Primary)
- `github.com/noamdesu/quarto-visual-editor`: `docs/design/design-tokens.md`, `docs/design/typography.md`, `docs/design/rtl-rules.md`, `docs/design/component-specs.md`, `docs/design/wireframes.md`, `docs/spec/locked-decisions.md`, `docs/adr/0001-writers-never-need-markdown.md`.

### Surveyed Tools & Official Documentation
- **Typora:** Writing Modes (Focus & Typewriter) — https://docs.typora.io/guide/writing-modes
- **Obsidian:** Typewriter Mode plugin & themes — https://community.obsidian.md/plugins/typewriter-mode
- **iA Writer:** Focus Mode & Typography/Line Length Settings — https://ia.net/writer/support/editor/focus-mode ; https://ia.net/writer/support/basics/settings/settings-windows
- **Bear 2:** Release notes (Hide Markdown, tables, typography, ToC) — https://blog.bear.app/2023/07/bear-2-is-here/ ; https://bear.app/faq/whats-new-in-bear-2/
- **Zettlr:** Citation Autocomplete, Sidebar & Live References, RTL issues/PR — https://docs.zettlr.com/en/editor/autocomplete.html ; https://docs.zettlr.com/en/sidebar/bibliography.html ; https://github.com/Zettlr/Zettlr/issues/4596 ; https://github.com/Zettlr/Zettlr/pull/6004
- **MarkText:** Overview & Editing Modes — https://marktext.me/ ; https://github.com/brshop/MarkText/blob/develop/docs/EDITING.md
- **Microsoft Word:** Simplified Ribbon & Focus Mode — https://support.microsoft.com/en-us/office/using-the-simplified-ribbon-in-word-for-the-web-c145ac47-ddea-497e-bacc-31699e09a6cc ; https://support.office.com/en-us/office/use-a-screen-reader-to-explore-and-navigate-word-a16a93f4-163f-4f48-a246-78c2573d8953
- **Google Docs:** Pageless vs. Pages, RTL controls, Smart Chips — https://support.google.com/docs/answer/11528737 ; https://support.google.com/docs/answer/65166 ; https://www.computerworld.com/article/1631765/how-to-use-smart-chips-in-google-docs-and-sheets.html
- **LibreOffice Writer:** User Interface Variants & Sidebar Decks (Writer Guide 25.2 / 26.2) — https://books.libreoffice.org/en/WG252/WG2521-UserInterfaceVariants.html ; https://books.libreoffice.org/en/WG262/WG26201-IntroducingWriter.html
- **Apple Pages:** Word-processing vs. Page Layout & Bidirectional Text — https://support.apple.com/guide/pages/aside/tan15b8f75a1/mac ; https://support.apple.com/guide/pages/use-bidirectional-text-tan297cf5754/mac
- **Notion:** Native Arabic & Hebrew RTL and UI Mirroring (Jan 2026) — https://www.notion.so/help/change-your-language ; https://21notion.com/en/notion-updates/arabic-hebrew-rtl
- **Craft:** Navigation & Sidebar Customization — https://support.craft.do/en/introduction/navigation
- **Ulysses:** Split View & RTL feedback — https://ulysses.app/tutorials/split-view ; https://apps.apple.com/il/app/ulysses-writing-app/id1225570693
- **Scrivener:** Distraction-Free Composition Mode & Inspector — https://www.literatureandlatte.com/blog/distraction-free-writing-with-scrivener
- **RStudio & Positron Visual Mode:** Quarto & Posit Official Docs — https://docs.posit.co/ide/user/ide/guide/documents/visual-editor.html ; https://quarto.org/docs/tools/positron/visual-editor.html ; https://rstudio.github.io/visual-markdown-editing/citations.html

### RTL Guidelines, Fonts & Icon Licenses
- **Material Design 3 Bidirectionality & RTL:** https://m3.material.io/foundations/layout/bidirectionality-rtl
- **Apple Human Interface Guidelines — Right to Left:** https://developer.apple.com/design/human-interface-guidelines/right-to-left
- **Font Licenses (all SIL OFL 1.1):** Noto Serif (https://fontsource.org/fonts/noto-serif/about), Noto Serif Hebrew (https://www.itsbaba.com/hebrew-fonts/noto-serif-hebrew), IBM Plex Sans Hebrew (https://www.npmjs.com/package/@fontsource/ibm-plex-sans-hebrew), IBM Plex Sans Arabic (https://www.npmjs.com/package/@fontsource/ibm-plex-sans-arabic), Frank Ruhl Libre (https://github.com/fontef/frankruhllibre), Source Serif 4 (https://fontsource.org/fonts/source-serif-4/about).
- **Icon Libraries:** Lucide Icons — ISC License (https://lucide.dev/license); Phosphor Icons — MIT License (https://github.com/phosphor-icons/core).
