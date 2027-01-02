# Wireframes — Direction A ("Scholarly Paper & Inspector")

Replaces the legacy Block Palette / source-tab wireframes. All layouts follow `docs/design/ui-design-language.md` (revised 2027-01-02):
- **English-only LTR interface, never mirrored.** Left drawer stays on the left; Inspector stays on the right; toolbar starts at the left. Only document text runs RTL.
- **No Block Palette, no source/preview tabs, no Page View.** Each block has `Show source` / `Hide source`. `Ctrl/Cmd+Shift+F4` shows the whole document's source (CORE-04, M3).
- **No File/Undo/Redo buttons in the toolbar** (these live in the OS system menu bar). **No Underline button.** Alignment lives in `Inspector → Text`.

---

## 1. M1b — Main Editor (No Drawers, No Inspector, No Citation Picker)

```
+----------------------------------------------------------------------------------+
| [Normal text v] | B  I  S  </>  Link | (•) (1.) (") | Auto | RTL | LTR          |
+----------------------------------------------------------------------------------+
|                                                                                  |
|              +----------------------------------------------------+              |
|              | Document Settings Card (read-only Title, no YAML)  |              |
|              | Title: Ottoman Provincial Archives                 |              |
|              | Language: [English v]                              |              |
|              | Direction: [Auto] [Right-to-left] [Left-to-right]  |              |
|              | [Show source]                                      |              |
|              +----------------------------------------------------+              |
|                                                                                  |
|              Ottoman Provincial Archives and Modern Historiography               |
|                                                                                  |
|              1. The Archival Field                                               |
|              Centered ~66ch serif prose column on warm paper                     |
|              (#FAF9F6 light / #1B1B19 charcoal dark — never a                    |
|              cream sheet in dark mode).                                          |
|                                                                                  |
|              | Indented block quote (bar on LEFT in LTR,                         |
|              | bar on RIGHT in RTL).                                             |
|                                                                                  |
+----------------------------------------------------------------------------------+
```

### M1b Inline States
- **Locked block (Table / Callout / Image / Equation / Code):** Formatted block with a label that says what it is (`Table: can't be edited here yet`) and `Show source`. Clicking `Show source` replaces the block in place with a `dir="ltr"` monospace box, where it can be edited, and `Hide source`.
- **Unreadable block:** Single calm neutral card (not red, not an error): `This part can't be shown` + `Show source`.
- **Footnote popover:** Small read-only popover anchored beside the superscript footnote number.
- **Link popover (`Ctrl/Cmd+K`):** Compact non-modal popover beside selected text with URL field, `Apply`, and `Remove link`.
- **RTL document (Hebrew / Arabic):** Same LTR English toolbar at top. Document headings, prose, quote bar (RIGHT), list markers (RIGHT), and table column 1 (RIGHT) run RTL; embedded English paragraphs run LTR.

---

## 2. M2a & M2b — Citations, Split Live Typst PDF Preview, and R Code Trust

```
+----------------------------------------------------------------------------------+
| [=] | [Normal text v] | B I S </> Link | Lists " | Auto RTL LTR | Fn Cite | O I  |
+----------------------------------------------------------------------------------+
| [Outline] [Library] |                               |  LIVE TYPST PDF PREVIEW    |
| ------------------- |  Warm paper / charcoal canvas |  +----------------------+  |
|  1. Introduction    |  Prose with inline chip       |  | Rendered Typst page  |  |
|  2. Ottoman Courts  |  (Said 1978, 45) inside the   |  | (real page breaks,   |  |
|    2.1 Registers    |  sentence.                    |  |  footnotes, biblio)  |  |
|  3. Conclusion      |                               |  |                      |  |
|                     |  Unresolved chip:             |  |                      |  |
|                     |  (khalidi1997?)               |  |                      |  |
|                     |  +-------------------------+  |  |                      |  |
|                     |  | Reference not found     |  |  |                      |  |
|                     |  | [Link or Add Reference] |  |  |                      |  |
|                     |  | Remove citation         |  |  |                      |  |
|                     |  +-------------------------+  |  +----------------------+  |
+---------------------+-------------------------------+----------------------------+
| 3,104 words · LTR · Chicago 17th · Typst PDF synced                              |
+----------------------------------------------------------------------------------+
```

This is how the window looks at the end of M2b, with two exceptions: the `Library` tab comes in M4, and the `Fn` button in M5.

### Citation Entry (Two-Phase, Non-Modal, On the Document Line)
1. **Trigger (`[[`, `\\`, `[@`, `Ctrl/Cmd+Shift+F8`):** Opens floating search popover directly below caret. In LTR paragraphs, left edge aligns with caret; in RTL paragraphs, **right edge aligns with caret**.
2. **Inline locator entry:** After choosing a source, the writer keeps typing **on the document line inside the chip** — e.g. `(Said 1978, 45|)`. Focus never moves to a field in the popover. A compact read-only preview popover below shows `Preview: (Said 1978, 45)`.

### R Code Trust Banner (M2b — Only When Document Contains Code)
```
+----------------------------------------------------------------------------------+
| ... toolbar ...                                           [Not yet trusted]      |
+----------------------------------------------------------------------------------+
| [shield] This document contains R code. Run it?   [Run code] [Don't run] Details |
+----------------------------------------------------------------------------------+
```
- After clicking `Run code`, the toolbar pill switches to a single document-level green `R on` switch. Code cells render without backtick fences and with **no per-cell `Silence` switch**.

---

## 3. M4, M5, M5L, M7, M8 & M9 — Library, Slash Menu, and Right Inspector

```
+----------------------------------------------------------------------------------+
| [=] | [Normal text v] | B I S </> Link | Lists " | Auto RTL LTR | Fn Cite | O [I]|
+----------------------------------------------------------------------------------+
| [Outline] [Library] |                               | [Text][Styles][Page][Cited]|
| ------------------- |  Warm paper canvas (~66ch)    | -------------------------- |
|  [Search library..] |                               | Text: Font, Size, Leading, |
|  Said (1978)        |  Typing "/" on an empty line  |   Alignment (Start/End..),|
|  כהן (2021) (RTL)   |  opens compact slash menu:    |   Direction, Spacing       |
|  الجبرتي (1805)     |  +----------------------+     | Styles: Named styles +     |
|                     |  | H1 / H2 / Quote      |     |   Update to match          |
|  (Import dialog:    |  | Callout / Table      |     | Page Setup: A4/Letter,     |
|   RIS/BibTeX/DOI)   |  | Footnote / Citation  |     |   Inside (Binding)/Outside |
|                     |  | R Code Block         |     |   margins, page numbers    |
|                     |  +----------------------+     | Cited: Refs in this doc    |
+---------------------+-------------------------------+----------------------------+
```

- **Left Drawer** has ONLY `Outline` and `Library` (never `Files`).
- **Right Inspector** has 4 tabs: `Text`, `Styles`, `Page Setup`, `Cited`.
- **Narrow viewport (`< 1100px`):** Both drawers collapse; toolbar condenses cleanly into a single row without wrapping or overflowing.
