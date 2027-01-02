# Quarto Visual Editor: Reference Mocks (Direction A, "Scholarly Paper & Inspector")

These are Round 2 AI-generated reference mockups (2027-01-02) for the coding agent, revised to follow Noam's approved Direction A feedback.

**Written rules win over images.** These mockups are illustrative, not pixel specs. Wherever any image conflicts with the written guidelines, follow the written rules. The authoritative sources are, in order: `docs/spec/`, `docs/adr/`, `docs/design/ui-design-language.md`, `docs/design/design-tokens.md`, `docs/design/typography.md`, `docs/design/rtl-rules.md`, `docs/design/wireframes.md`, `docs/design/component-specs.md`, and `docs/design/handoff.md`.

The images are too heavy for GitHub, so they are only on Noam's Mac, in this folder, and Git ignores them. Each has its exact prompt here in a `.txt` file with the same name. Dropped Round 1 images (`02`, `07`, `09`, `18`, `19`, `20`, `21`) have been removed.

---

## Index by Milestone

### M1b (No drawers, no Inspector, no citation picker)
| ID | File | Shows |
|---|---|---|
| N1 | `m1b-n01-main-editor-en.jpg` | Main editor, English: title, headings, quote, bulleted list, bold/italic, link, M1b toolbar (groups b–e) |
| N2 | `m1b-n02-document-settings-card.jpg` | Document settings card (read-only Title, Language, Direction, `Show source`, no YAML) |
| N3 | `m1b-n03-locked-table-source-toggle.jpg` | Same locked table twice: formatted with `Table: can't be edited here yet` + `Show source`, then monospace LTR source + `Hide source` |
| N4 | `m1b-n04-unreadable-block-notice.jpg` | Calm neutral notice `This part can't be shown` + `Show source` (not red, not an error) |
| N5 | `m1b-n05-locked-blocks-formatted.jpg` | Callout, archival image with caption, equation, and R code cell without fences, each locked |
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
| 03b | `m2b-03b-citation-inline-locator.jpg` | Source chosen; page number typed directly inside `(Said 1978, 45|)` on the document line with read-only preview below |
| 13 | `m2a-13-invalid-citation-chip.jpg` | Unresolved citation `(khalidi1997?)` in red chip style (once) with `Link or Add Reference` and `Remove citation` |

### M2b
| ID | File | Shows |
|---|---|---|
| 06 | `m2b-06-dark-split-typst.jpg` | Dark charcoal editor canvas on the left, white rendered Typst PDF page on the right; tabs only inside the left drawer |
| 16 | `m2b-16-r-trust-banner.jpg` | First-open inline R trust banner (`Run code` / `Don't run` / `Details`), amber `Not yet trusted` pill, Middle Eastern Studies prose |
| 17 | `m2b-17-r-chunk-output-preview.jpg` | R code cell with inline chart output, live Typst PDF preview, and document-level green `R on` pill |

### M4
| ID | File | Shows |
|---|---|---|
| 05 | `m4-05-library-multiscript.jpg` | Left drawer `Library` tab with English, Hebrew, and Arabic (Naskh) records alongside mixed-script prose |
| 15 (RIS) | `m4-15-import-ris-bibtex-doi.jpg` | Reference import dialog with a drop zone for RIS files |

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
| 15 (BibTeX, DOI) | `m4-15-import-ris-bibtex-doi.jpg` | Shared import dialog for BibTeX files and DOI lookup |

---

## Known Deviations — Do NOT Copy These from the Images

The document-level R indicator (`R on` or `Not yet trusted`) belongs only in `m2b-16-r-trust-banner.jpg` and `m2b-17-r-chunk-output-preview.jpg`, which show code. No screen without code shows it.

- **Toolbars across the set:** Icons vary between images, and some list, Quote, Footnote, Cite and Preview icons are unclear or missing. Many later-milestone toolbars omit Footnote or Preview, and several omit a selected direction state. Follow the toolbar order and controls in `docs/design/ui-design-language.md`.
- **`m1b-n02-document-settings-card.jpg`:** It doesn't show a document with no language, or with another one: see the guidelines. The toolbar has an extra chevron at its right end and repeats a numbered-list style icon.
- **`m1b-n03-locked-table-source-toggle.jpg`:** The source shown is not a table: without a line of dashes Pandoc reads it as paragraphs, and Quarto 2 doesn't read such simple tables even with one. The real app shows the block's exact source from the .qmd, such as a pipe table. The toolbar has an extra code icon, and LTR is highlighted where Auto should be.
- **`m1b-n05-locked-blocks-formatted.jpg`:** The blocks have only a padlock. Each needs its label and a `Show source` button, as in N3. The `R on` pill doesn't belong here: M1b doesn't run code.
- **`m1b-n06-footnote-popover.jpg` and `m1b-n07-link-inline-field.jpg`:** Each popover sits too far below the text it belongs to; place it next to the footnote marker or the selected text.
- **`m1b-n08-hebrew-rtl-editor.jpg`, `m1b-n08d-hebrew-rtl-dark.jpg` and `m1b-n10-hebrew-settings-locked-table.jpg`:** Some Hebrew sample words are misspelled or awkward, such as the rendering of העות'מאנית. N10 also highlights no direction in its toolbar although the settings card selects Right-to-left.
- **`m1b-n09-arabic-rtl-naskh.jpg`:** The first two Arabic list items have a stray quotation mark, and the quotation shows only an opening mark.
- **`m1b-n12-main-editor-narrow.jpg`:** The Strikeout `S` has no visible strike. The `S` in `m7-04-inspector-page-setup.jpg` and `m2b-17-r-chunk-output-preview.jpg` also lacks a clear strike.
- **`m2a-03a-citation-trigger-search.jpg`, `m2b-16-r-trust-banner.jpg` and `m5-08-slash-menu.jpg`:** The toolbar highlights `RTL` on an English document. Use `Auto` or `LTR`.
- **`m2a-03he-citation-popover-hebrew.jpg`:** The citation trigger is drawn as two nearly vertical strokes. The trigger is `[[`, as shown in `m2a-03a-citation-trigger-search.jpg`.
- **`m2a-13-invalid-citation-chip.jpg`:** The Footnote position shows a duplicate code icon `</>`.
- **`m2b-03b-citation-inline-locator.jpg`:** It belongs to M2a, whatever its name says. The hint `; to add source` comes in M6. The Strikeout `S` is underlined instead of crossed through, the numbered-list control is missing or obscured, and the drawer stacks `Outline` and `Library` vertically instead of showing adjacent tabs.
- **`m2b-06-dark-split-typst.jpg`:** Much of the PDF preview contains garbled text. The preview should render the same text as the document.
- **`m4-05-library-multiscript.jpg`:** The Hebrew sentence is awkward and widely spaced, and its citation chip is oversized. The comma is on the correct side (left of the chip) but separated from it by a gap. In implementation, place trailing Hebrew/Arabic punctuation directly to the **LEFT** of the chip with none before it, and keep the chip inline at normal text size. The Quote button also appears selected.
- **`m4-15-import-ris-bibtex-doi.jpg`:** There is no Paste BibTeX tab. The single-row toolbar repeats the numbered-list and Quote icons.
- **`m5-08-slash-menu.jpg`:** The Cite button uses a code icon, and the empty Outline drawer contains a decorative drawing of a column.
- **`m5l-10-inspector-text.jpg`:** Alignment is Start / Center / End / Justified, not Left and Right. The toolbar has a stray `12` before the Quote icon and lacks the drawer button at its left end. Some alignment and direction icons in the Inspector are inaccurate.
