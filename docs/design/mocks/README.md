# Quarto visual editor: reference mocks (Direction A, "Scholarly Paper & Inspector")

These are 21 AI-generated reference images (Grok image, 2027-01-02) for the coding agent.
**They are illustrative, not pixel specs.** If an image conflicts with the written rules, the rules win.
The authoritative sources are, in order: docs/spec/ (approved 2026-12-30), docs/adr/, docs/design/, and
/workspace/design-research/ui-design-language.md (guidelines, tokens, fonts, RTL rules).
Each image's final prompt is in the .txt file with the same name.

| # | File | Shows |
|---|------|-------|
| 01 | 01-main-ltr-light.jpg | LTR light editor; start drawer (Outline/Files/Library), one-row toolbar, "R on" pill, citation chips |
| 02 | 02-main-rtl-hebrew.jpg | Mirrored Hebrew editor; drawer on the right, Latin author-year chips inside RTL text |
| 03 | 03-citation-picker-locator.jpg | Citation popover anchored at the caret: search, locator strip ("p. 45"), Add cite, Suppress author, live preview |
| 04 | 04-inspector-page-setup.jpg | Page Setup: A4, orientation, Top/Bottom/Inside (Binding)/Outside margins, columns, page numbers |
| 05 | 05-library-multiscript.jpg | Library with English, Hebrew and Arabic (Naskh) records, status dots, preview |
| 06 | 06-dark-split-typst.jpg | Dark mode with split Typst PDF preview, amber "Not yet trusted" pill |
| 07 | 07-arabic-rtl-naskh.jpg | Mirrored Arabic editor in Naskh |
| 08 | 08-slash-menu.jpg | `/` menu at paragraph start |
| 09 | 09-command-palette.jpg | Cmd/Ctrl+K command palette |
| 10 | 10-inspector-text.jpg | Inspector Text tab: spacing, indents, keep-with-next, Auto/LTR/RTL |
| 11 | 11-inspector-styles.jpg | Inspector Styles tab: named styles, Update Style from Selection, style set |
| 12 | 12-inspector-cited.jpg | Inspector Cited tab: CSL switcher, cited list, missing-metadata warning |
| 13 | 13-invalid-citation-chip.jpg | Unresolved chip with "Link or Add Reference" |
| 14 | 14-library-record-editor.jpg | Record editor with completeness badge, empty required field |
| 15 | 15-import-ris-bibtex-doi.jpg | Import: drop zone, RIS/BibTeX, DOI lookup |
| 16 | 16-r-trust-banner.jpg | First-open R trust prompt (CORE-11) as an inline banner, not a modal |
| 17 | 17-r-chunk-output-preview.jpg | R chunk with Silence toggle and output in preview |
| 18 | 18-focus-mode-selection-bar.jpg | Focus mode with floating selection bar |
| 19 | 19-page-view-landscape-section.jpg | Page view with a landscape section between portrait pages |
| 20 | 20-narrow-laptop-collapsed.jpg | Narrow window, both drawers collapsed to edge strips |
| 21 | 21-dark-rtl-hebrew.jpg | Dark mirrored Hebrew editor |

## Known deviations: do NOT copy these from the images
- **Invented chrome:** the app name "ScholarWrite" (16), the Share and AI-sparkle buttons (03), the "Zotero connected" panel and the Favorites/Collections rows (03). Zotero sync is undecided; v1 only commits to RIS/BibTeX/CSL-JSON/DOI import.
- **Tabs in the toolbar:** 06, 11, 12, 13, 14, 16 and 19 repeat the drawer or Inspector tabs in the top toolbar. Tabs live only inside their drawer. There are no source/preview tabs; source view is a command (ADR-0001).
- **Chip punctuation:** the stray commas (02) and stray parentheses (07) next to chips are render artifacts. The chip holds the whole formatted citation, punctuation follows normal text order, and Latin runs are bidi-isolated.
- **RTL drawer tab order:** in 02, 07 and 21 the tab row runs LTR. In RTL the order mirrors, so Outline is at the start (right).
- **No trigger hint in 03:** the primary triggers are `[[` and `\\`; `[@` and Ctrl/Cmd+Shift+F8 also work (ADR-0001, CIT-01).
- **Chips without parentheses** in 12; **the duplicated citation** in 13; **"Complete" shown alongside "2 fields missing"** in 14.
- **Margin labels** in 19 read Inner/Outer. Use "Inside (Binding)" and "Outside".
- **Sample content** in 16 (gene expression) is a placeholder. Fixtures should be Middle Eastern Studies texts (Said 1978, Hourani 1991, Khalidi 1997).
- **Toolbar and title bar** vary slightly between images. Follow the five-group toolbar in the guidelines.

## For Claude: please weigh in
Before you build any UI, review ../ui-design-language.md and these mocks against docs/spec/, docs/adr/ and the other docs/design/ files. Then write back to Noam:
1. Whether Direction A works for the milestones as sequenced, including M1b, M2a and M2b.
2. Any conflicts with the spec, the ADRs or the design tokens, and which side you would change.
3. What you would simplify or add in the guidelines, with reasons.
4. Which mocks you would use as the reference for each milestone.
Don't start implementing until Noam has read your review.
