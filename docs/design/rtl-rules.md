# RTL Rules — Quarto Visual Editor: direction, mirroring, bidirectional isolation, and PDF parity for Hebrew, Arabic, and English.

Related files: `component-specs.md`, `typography.md`, `wireframes.md`, and `handoff.md`.

Day-one RTL is a **non-negotiable P0 constraint** (`CORE-10`, Locked Decision 5). Hebrew and Arabic are not bolted on by flipping a global stylesheet at the end—every component is authored in **CSS logical properties** from line one.

---

## 1. CSS Logical Properties Rule (Mandatory)

Claude Code must **never** use physical `left`/`right` properties for layout, spacing, borders, or positioning (ESLint / Stylelint rule recommended: `liberty/use-logical-spec`).

| Forbidden physical property | Required logical property |
|---|---|
| `margin-left` / `margin-right` | `margin-inline-start` / `margin-inline-end` |
| `padding-left` / `padding-right` | `padding-inline-start` / `padding-inline-end` |
| `border-left` / `border-right` | `border-inline-start` / `border-inline-end` |
| `left` / `right` (positioning) | `inset-inline-start` / `inset-inline-end` |
| `text-align: left` / `right` | `text-align: start` / `end` |
| `border-top-left-radius` | `border-start-start-radius` |
| `float: left` / `right` | `float: inline-start` / `inline-end` (prefer Flex/Grid) |

---

## 2. What Mirrors in RTL vs. What Never Mirrors

### Always Mirrors (when UI is RTL: `<html dir="rtl">`)
- **App layout:** File Browser moves to the **right** (`inline-start`); Inspector (Bibliography / Styles / Outline) moves to the **left** (`inline-end`).
- **Title bar & toolbar flow:** Sidebar toggle, document title, formatting cluster, and Preview/PDF button flow right-to-left.
- **Directional UI icons:** Back/forward arrows, list bullet/indent icons, sidebar collapse chevrons, alignment icons (Start-align = flush right), and disclosure triangles mirror via `transform: scaleX(-1)` on `[dir="rtl"] .icon-directional`.
- **Trust banner (CORE-11.AC6):** Shield icon sits at inline-start (right); **Run code** and **Don't run** buttons sit at inline-end (left) with primary action first in reading order.
- **Styles pane (FMT-21.AC6):** Panel mirrors; alignment labels stay logical (**Start / Center / End / Justified**); first-line indent indents from the right edge in RTL paragraphs.
- **Picker & Locator Popover anchoring:** Anchor their **inline-start (right) edge** to the visual caret in RTL paragraphs (CIT-01.AC7).

### Never Mirrors (Always LTR)
- **Code cells & inline code:** R, Python, YAML, and Typst code blocks are always `dir="ltr"` and `text-align: left`, even inside an RTL document.
- **Numbers, page ranges & years:** `1978`, `p. 45`, `pp. 33–35`, `1.5×`, `12 pt` remain LTR.
- **Citation keys & filenames:** Raw citekeys (never shown in picker, only in source mode) and file extensions (`.qmd`, `.bib`) are wrapped in `<bdi>` so `פרק.qmd` renders cleanly without `.qmd` jumping to the wrong side (CORE-11.AC6).
- **Checkmarks, clocks, search magnifying glass, shield, trash, lock, and play/run triangles:** Non-directional or universally LTR symbols do **not** flip.
- **Source Mode editor:** Raw Markdown/YAML source mode keeps line numbers on the physical left and code in LTR (with per-line bidi rendering for Hebrew/Arabic prose).

---

## 3. Document Direction vs. Paragraph Direction

UI chrome direction (`<html dir="rtl" | "ltr">`) is **independent** of document prose direction, and document prose direction is **per-paragraph** (`CORE-10` + `/workspace/quarto-editor/verification/rtl-citeproc/FINDINGS.md`):

1. **Explicit `dir` attribute wins:** If a fenced div or heading carries explicit `{dir="rtl"}` or `{dir="ltr"}` in `.qmd`, the Tiptap block node sets `dir="rtl"` or `dir="ltr"` explicitly.
2. **Otherwise, First-Strong Character Detection:** Each paragraph/heading resolves its direction from its **first strong Unicode directional character** (Hebrew `U+0590–05FF` or Arabic `U+0600–06FF` → `rtl`; Latin → `ltr`), **skipping inline citation nodes, inline code, and math** so a Hebrew sentence starting with an English narrative citation (`@said1978 טוען כי...`) stays **RTL**!
3. **Per-script line-height attribute:** Set `data-script="he" | "ar" | "la"` on each paragraph node from the same detector so CSS applies `--leading-prose-hebrew` (1.72), `--leading-prose-arabic` (1.85), or `--leading-prose-latin` (1.65) automatically.
4. **DOM implementation:** Render `dir="rtl"` or `dir="ltr"` directly on the Tiptap `<p>` / `<h1..6>` element (computed by a lightweight ProseMirror plugin rather than relying solely on browser `dir="auto"`, because browser `dir="auto"` does NOT skip `<bdi>` citation nodes if they appear at character 0).

---

## 4. Bidi Isolation for Citation Nodes

Mixed-script citations are the #1 place editors break RTL prose. Example:
- Hebrew sentence: `כפי שטען החוקר במחקרו המכונן (Said 1978, 45), השיח המזרחני...`
- Arabic sentence: `كما أشار الباحث في دراسته التأسيسية (Said 1978, 45)، فإن الخطاب...`

Without bidi isolation, the trailing comma `,` or Arabic comma `،` and closing parenthesis `)` get absorbed into the LTR English run and jump to the wrong side of the chip.

### Mandatory DOM & CSS Pattern
```html
<span class="citation-chip" data-node-view-wrapper contenteditable="false">
  <bdi class="citation-chip__text" dir="auto">(Said 1978, 45)</bdi>
</span>
```
```css
.citation-chip {
  display: inline-flex;
  align-items: baseline;
  unicode-bidi: isolate;
  vertical-align: baseline;
}
```
- **Why both `<bdi>` and `unicode-bidi: isolate`:** `<bdi>` guarantees UBA isolation in HTML/WebKitGTK even before CSS loads; `unicode-bidi: isolate` on the wrapper ensures ProseMirror's atomic inline NodeView never leaks its internal LTR run into surrounding Hebrew/Arabic punctuation.
### Multi-Cite Chips with Mixed Scripts

Every individual cite inside a multi-cite chip is wrapped in its own `<bdi dir="auto">`. The separators (the semicolon plus a following space) and the outer parentheses belong to the chip itself and render in **the chip's own direction**, outside those inner isolates. A mixed Hebrew and English citation previously rendered with a misplaced semicolon when the separators were left inside a single mixed run; this markup is mandatory.

```html
<!-- Mixed Hebrew + English multi-cite in an RTL paragraph: [@cohen2021; @said1978, p. 45] -->
<span class="citation-chip citation-chip--multi" data-node-view-wrapper dir="rtl"
      contenteditable="false">(<bdi dir="auto">כהן 2021</bdi>; <bdi dir="auto">Said 1978, 45</bdi>)</span>

<!-- The same two cites in an LTR paragraph -->
<span class="citation-chip citation-chip--multi" data-node-view-wrapper dir="ltr"
      contenteditable="false">(<bdi dir="auto">כהן 2021</bdi>; <bdi dir="auto">Said 1978, 45</bdi>)</span>
```

```css
.citation-chip {
  unicode-bidi: isolate;
}
.citation-chip--multi {
  /* Explicit dir="rtl" or dir="ltr" equal to the surrounding paragraph's direction. */
  display: inline-block;
}
.citation-chip--multi > bdi {
  unicode-bidi: isolate;
  white-space: nowrap;
}
```

- **Chip direction:** For a parenthetical multi-cite, set the outer chip's explicit `dir` to the resolved direction of its surrounding paragraph (`rtl` for Hebrew or Arabic, `ltr` for English) and recompute it whenever that paragraph's direction changes. Do not use `dir="auto"` on the outer multi-cite chip, because it would take its direction from whichever cite happens to come first. Grouped citations are always parenthetical.
- **Separators and parentheses:** Write them as plain text nodes directly inside the outer chip: the opening `(`, then the individual cites in saved source order with `; ` between adjacent cites, then the closing `)`. Never put a separator or an outer parenthesis inside an inner `<bdi>`, and do not add extra hairline elements that could be read as punctuation.
- **Inside each cite:** Each inner `<bdi dir="auto">` contains that source's author, year, and any locator, prefix, and suffix belonging to it. If one cite itself mixes scripts (for example a Hebrew prefix `ראו` on an English source), wrap its prefix and suffix in their own nested `<bdi dir="auto">` and keep that cite's overall direction consistent with its author; for a suppressed-author single cite or suppressed item starting with a year, set the inner item to an explicit direction (`dir="ltr"` for a numeric year) so the year cannot alter neighboring items.
- **Expected visual order:** In a Hebrew or Arabic paragraph containing `[@cohen2021; @said1978, p. 45]`, the opening parenthesis appears at the **right** edge, followed leftward by `כהן 2021`, then the semicolon, then `Said 1978, 45` (read left-to-right internally), then the closing parenthesis at the **left** edge. In an English paragraph the same sequence reads left to right: `(כהן 2021; Said 1978, 45)`.
- **Apply in reverse order as well:** With `[@said1978, p. 45; @cohen2021]`, Said is the first cite in logical reading order. Reordering sources in the locator editor only rewrites the order of the inner `<bdi>` elements.
- **Surrounding punctuation** stays in the paragraph as normal text outside the chip. Do not serialize display isolates or Unicode bidi control characters into the `.qmd` file.
- **PDF:** Generate the equivalent isolation in Typst output for grouped mixed-script citations so each cite is isolated and the group delimiters and separators follow the paragraph direction. Verify against the rendered PDF.

---

## 5. Caret, Selection & IME Across Bidi Boundaries (WebKitGTK Notes)

Per Spec Section 4, Linux Tauri runs on **WebKitGTK**, where bidi caret behavior can differ from Chromium:
- **Atomic NodeView (`atom: true`, `selectable: true`):** Treat the citation chip as a single inline atom so arrowing into it selects the whole chip rather than trapping the caret inside a dead bidi boundary.
- **Visual vs. logical arrow movement:** Left/Right arrow keys move **visually** across the line (standard UBA/WebKit behavior). Pressing `Enter` while a chip is selected opens the Locator Inline Editor; pressing `Backspace` removes the chip in one undoable transaction.
  - **Not met on Windows yet (seen 2027-01-02):** WebView2, like all Chromium, moves through an opposite-direction word in reading order. CORE-10.AC4 needs the editor to move the caret itself there. The real-window test states what each engine does.
- **Hebrew/Arabic IME & Nikud composition (`CORE-10.AC9–AC15`):** Never mutate DOM attributes (`dir`, `data-script`) mid-`compositionstart`..`compositionend`. Defer direction recomputation until `compositionend` or next transaction after composition.
- **Zero-width boundary guard:** Do not insert persistent U+200F/U+200E characters into the `.qmd` file (Hard Constraint 2: byte-identical round trip). All isolation lives purely in the editor DOM and Typst render filter.

---

## 6. Picker & Popover Anchoring in RTL

- Measure the caret's viewport `DOMRect` via `editor.view.coordsAtPos(from)`.
- **In an RTL paragraph:** Align the picker's **right edge (`inline-start`)** to `caretRect.right` (`left = caretRect.right - pickerWidth`).
- **Viewport clamping (CIT-01.AC7):** Clamp `left = Math.max(12, Math.min(left, window.innerWidth - pickerWidth - 12))` so typing near the left edge of an RTL line never clips the picker off-screen.
- **Vertical flip:** Default `top = caretRect.bottom + 6`. If `top + pickerMaxHeight > window.innerHeight - 16`, flip above the line (`top = caretRect.top - pickerHeight - 6`).

---

## 7. Keyboard Shortcuts in RTL Layouts

- **Bind shortcuts by physical key (`KeyboardEvent.code`), not layout character:** Pressing `Ctrl+B` while the OS keyboard is in Hebrew (`Ctrl+נ`) or Arabic (`Ctrl+لا`) MUST still toggle Bold! Same for `Ctrl+I`, `Ctrl+S`, `Ctrl+Z`, `Ctrl+K`, and `Shift+Ctrl+F8`.
- **Trigger detection (`[@`, `@`):** `@` is `Shift+2` on US/Hebrew/Arabic keyboards; `[` is on the physical `[` key (Hebrew `]`, Arabic `ج`). Detect the emitted character `[@` or `@`, AND provide `Shift+Cmd/Ctrl+F8` as a zero-layout-friction fallback so scholars never have to switch OS keyboard layout just to cite.

---

## 8. Typst PDF Parity (`/workspace/quarto-editor/verification/rtl-citeproc/FINDINGS.md`)

So the rendered Typst PDF matches the visual editor 1:1:
- Document default in YAML: `lang: he` (or `ar`) emits `#set text(lang: "he", dir: rtl)`.
- Per-paragraph direction is emitted by `rtl-direction2.lua` (`at: post-quarto`), which mirrors the editor's first-strong detector (honoring explicit `dir` attributes and skipping citations/code/math) and wraps each block in `#[#set text(dir: ...)]`.
- Citeproc bibliography entries (`<ref-ID>` blocks) get a Typst `#show block` rule setting first-strong direction and full-width right alignment for RTL / left alignment for LTR.
- Hanging indent (`FMT-30`) injects `#set par(hanging-indent: ..., first-line-indent: 0em)` inside `#refs` at render time without modifying `.qmd`.