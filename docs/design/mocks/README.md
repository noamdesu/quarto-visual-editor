# Quarto Visual Editor: Reference Mocks (Direction A, "Scholarly Paper & Inspector")

These are Round 2 AI-generated reference mockups (2027-01-02) for the coding agent, revised to follow Noam's approved Direction A feedback.

**Written rules win over images.** These mockups are illustrative, not pixel specs. Wherever any image conflicts with the written guidelines, follow the written rules. The authoritative sources are, in order: `docs/spec/`, `docs/adr/`, `docs/design/ui-design-language.md`, `docs/design/design-tokens.md`, `docs/design/typography.md`, `docs/design/rtl-rules.md`, `docs/design/wireframes.md`, `docs/design/component-specs.md`, and `docs/design/handoff.md`.

Each generated image has its exact prompt in a `.txt` file with the same name. Dropped Round 1 images (`02`, `07`, `09`, `18`, `19`, `20`, `21`) have been removed.

---

## Index by Milestone

### M1b (No drawers, no Inspector, no citation picker)
| ID | File | Shows |
|---|---|---|
| N1 | `m1b-n01-main-editor-en.jpg` | Main editor, English: title, headings, quote, bulleted list, bold/italic, link, M1b toolbar (groups b–e) |
| N2 | `m1b-n02-document-settings-card.jpg` | Document settings card (read-only Title, Language, Direction, `Show source`, no YAML) |
| N3 | `m1b-n03-locked-table-source-toggle.jpg` | Same locked table twice: formatted with `Table: can't be edited here yet` + `Show source`, then monospace LTR source + `Hide source` |
| N4 | `m1b-n04-unreadable-block-notice.jpg` | Calm neutral notice `This part can't be shown` + `Show source` (not red, not an error) |
| N5 | `m1b-n05-locked-blocks-formatted.jpg` | Callout, archival image with caption, equation, and R code cell without fences, each quietly locked; `R on` pill shown because code is present |
| N6 | `m1b-n06-footnote-popover.jpg` | Footnote superscript in prose with small read-only popover beside it |
| N7 | `m1b-n07-link-inline-field.jpg` | Non-modal inline link field beside selected text with URL, `Apply`, and `Remove link` |
| N8 | `m1b-n08-hebrew-rtl-editor.jpg` | Hebrew document in English LTR UI: quote line on RIGHT, numbered list on RIGHT, one English LTR paragraph |
| N8 (dark) | `m1b-n08d-hebrew-rtl-dark.jpg` | Dark mode version of N8 on warm charcoal canvas (`#1B1B19`), English LTR UI |
| N9 | `m1b-n09-arabic-rtl-naskh.jpg` | Arabic document in Naskh typeface, English LTR UI: quote line on RIGHT, numbered list on RIGHT, one English LTR paragraph |
| N10 | `m1b-n10-hebrew-settings-locked-table.jpg` | Hebrew document with English-UI settings card and locked table whose first column is on the RIGHT |
| N11 | `m1b-n11-main-editor-dark.jpg` | N1 in dark mode on warm charcoal canvas (`#1B1B19`), not a cream page |
| N12 | `m1b-n12-main-editor-narrow.jpg` | N1 in a narrow window with single-row collapsed toolbar |

### M2a
| ID | File | Shows |
|---|---|---|
| 03a | `m2a-03a-citation-trigger-search.jpg` | Typing `[[` opens a non-modal citation search popover at the caret |
| 03 (Hebrew) | `m2a-03he-citation-popover-hebrew.jpg` | Hebrew RTL paragraph in English LTR UI; citation popover's RIGHT edge aligns with the caret |
| 13 | `m2a-13-invalid-citation-chip.jpg` | Unresolved citation `(khalidi1997?)` in red chip style (once) with `Link or Add Reference` and `Remove citation` |

### M2b
| ID | File | Shows |
|---|---|---|
| 03b | `m2b-03b-citation-inline-locator.jpg` | Source chosen; page number typed directly inside `(Said 1978, 45|)` on the document line with read-only preview below |
| 06 | `m2b-06-dark-split-typst.jpg` | Dark charcoal editor canvas on the left, white rendered Typst PDF page on the right; tabs only inside the left drawer |
| 16 | `m2b-16-r-trust-banner.jpg` | First-open inline R trust banner (`Run code` / `Don't run` / `Details`), amber `Not yet trusted` pill, Middle Eastern Studies prose |
| 17 | `m2b-17-r-chunk-output-preview.jpg` | R code cell with inline chart output, live Typst PDF preview, and document-level green `R on` pill |

### M4
| ID | File | Shows |
|---|---|---|
| 05 | `m4-05-library-multiscript.jpg` | Left drawer `Library` tab with English, Hebrew, and Arabic (Naskh) records alongside mixed-script prose |
| 15 (RIS) | `m4-15-import-ris-bibtex-doi.jpg` | Reference import dialog with RIS/BibTeX drop zone, Paste BibTeX, and DOI lookup |

### M5
| ID | File | Shows |
|---|---|---|
| 08 | `m5-08-slash-menu.jpg` | Non-modal `/` slash menu at paragraph start (no Block Palette) |

### M5L
| ID | File | Shows |
|---|---|---|
| 10 | `m5l-10-inspector-text.jpg` | Right Inspector `Text` tab: font, size, line spacing, Alignment, paragraph direction, spacing |
| 11 | `m5l-11-inspector-styles.jpg` | Right Inspector `Styles` tab beside the document |

### M7
| ID | File | Shows |
|---|---|---|
| 04 | `m7-04-inspector-page-setup.jpg` | Right Inspector `Page Setup` tab beside Continuous Paper canvas (no Page View) |

### M8 and M9
| ID | File | Shows |
|---|---|---|
| 12 | `m8-12-inspector-cited.jpg` | Right Inspector `Cited` tab with a selected inline citation and a missing-publisher warning |
| 14 | `m8-14-library-record-editor.jpg` | Reference Record Editor showing only `2 fields missing` (not `Complete`) |
| 15 (BibTeX, DOI) | `m4-15-import-ris-bibtex-doi.jpg` | Shared import dialog showing `Paste BibTeX` and `Lookup by DOI` tabs |

---

## Known Deviations — Do NOT Copy These from the Images

The document-level R indicator (`R on` or `Not yet trusted`) appears only in `m1b-n05-locked-blocks-formatted.jpg`, `m2b-16-r-trust-banner.jpg` and `m2b-17-r-chunk-output-preview.jpg`, each of which shows code. No screen without code shows it.

- **Toolbars across the set:** Icons vary between images, and some list, Quote, Footnote, Cite and Preview icons are unclear or missing. Many later-milestone toolbars omit Footnote or Preview, and several omit a selected direction state. Follow the toolbar order and controls in `docs/design/ui-design-language.md`.
- **`m1b-n02-document-settings-card.jpg`:** The toolbar has an extra chevron at its right end and repeats a numbered-list style icon.
- **`m1b-n03-locked-table-source-toggle.jpg`:** Not a defect: the revealed source is a valid Pandoc *simple table* with a `Table:` caption. The real app shows the block's exact source from the .qmd, whatever table syntax it uses (pipe, grid or simple). The toolbar in this image has an extra code icon, and LTR is highlighted where Auto should be.
- **`m1b-n06-footnote-popover.jpg` and `m1b-n07-link-inline-field.jpg`:** Each popover sits too far below the text it belongs to; place it next to the footnote marker or the selected text.
- **`m1b-n08-hebrew-rtl-editor.jpg`, `m1b-n08d-hebrew-rtl-dark.jpg` and `m1b-n10-hebrew-settings-locked-table.jpg`:** Some Hebrew sample words are misspelled or awkward, such as the rendering of העות'מאנית. N10 also highlights no direction in its toolbar although the settings card selects Right-to-left.
- **`m1b-n09-arabic-rtl-naskh.jpg`:** The first two Arabic list items have a stray quotation mark, and the quotation shows only an opening mark.
- **`m1b-n12-main-editor-narrow.jpg`:** The Strikeout `S` has no visible strike. The `S` in `m7-04-inspector-page-setup.jpg` and `m2b-17-r-chunk-output-preview.jpg` also lacks a clear strike.
- **`m2a-03a-citation-trigger-search.jpg`, `m2b-16-r-trust-banner.jpg` and `m5-08-slash-menu.jpg`:** The toolbar highlights `RTL` on an English document. Use `Auto` or `LTR`.
- **`m2a-03he-citation-popover-hebrew.jpg`:** The citation trigger is drawn as two nearly vertical strokes. The trigger is `[[`, as shown in `m2a-03a-citation-trigger-search.jpg`.
- **`m2a-13-invalid-citation-chip.jpg`:** The Footnote position shows a duplicate code icon `</>`.
- **`m2b-03b-citation-inline-locator.jpg`:** The Strikeout `S` is underlined instead of crossed through, the numbered-list control is missing or obscured, and the drawer stacks `Outline` and `Library` vertically instead of showing adjacent tabs.
- **`m2b-06-dark-split-typst.jpg`:** Much of the PDF preview contains garbled text. The preview should render the same text as the document.
- **`m4-05-library-multiscript.jpg`:** The Hebrew sentence is awkward and widely spaced, and its citation chip is oversized. The comma is on the correct side (left of the chip) but separated from it by a gap. In implementation, place trailing Hebrew/Arabic punctuation directly to the **LEFT** of the chip with none before it, and keep the chip inline at normal text size. The Quote button also appears selected.
- **`m4-15-import-ris-bibtex-doi.jpg`:** The single-row toolbar repeats the numbered-list and Quote icons.
- **`m5-08-slash-menu.jpg`:** The Cite button uses a code icon, and the empty Outline drawer contains a decorative drawing of a column.
- **`m5l-10-inspector-text.jpg`:** The toolbar has a stray `12` before the Quote icon and lacks the drawer button at its left end. Some alignment and direction icons in the Inspector are inaccurate.

---


## For Claude: please weigh in
Before you build any UI, review `docs/design/ui-design-language.md` and these mocks against `docs/spec/`, `docs/adr/` and the other `docs/design/` files. Then write back to Noam:
1. Whether Direction A works for the milestones as sequenced, including M1b, M2a and M2b.
2. Any conflicts with the spec, the ADRs or the design tokens, and which side you would change.
3. What you would simplify or add in the guidelines, with reasons.
4. Which mocks you would use as the reference for each milestone.
Don't start implementing until Noam has read your review.
