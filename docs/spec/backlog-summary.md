Status: APPROVED by Noam Sellam, 2026-12-30. Coding agents may proceed, halting for review after M2b and at every milestone after that.

Sibling files: milestones.md (all 13 milestones, their items, entry and exit criteria, tests and review stops); locked-decisions.md (locked decisions and hard constraints); citation-model.md (citations, library, citeproc, hanging indents and direction); bundle-format.md (.qmd output, round-trip rules, project layout and filters); ime-criteria.md (CORE-10 and IME composition); runtime-pin.md (runtime versions and environment); acceptance-criteria.md (complete text of every acceptance criterion).

# Backlog summary

Repackaged from the Quarto Visual Editor executable specification, version 1.0, 2026-12-30 (plan revision 5.1, backlog v1), using the bundle state updated at 12:25 on 2026-12-30. No decision, criterion or backlog content was changed. References such as "section 5.4" inside quoted text refer to sections of that source specification; their content is reproduced in this set of files. Evidence paths are provenance only; nothing in the original archive is needed.

There are **80 active items: 54 P0, 21 P1 and 5 P2**. There are 676 active acceptance criteria on active items and 18 retired criteria. 75 items are scheduled across 13 milestones; 5 P2 items are deferred.

## Full acceptance criteria

The complete acceptance criteria are too long to append here without making this file unwieldy (about 30,000 words). They are written as an eighth file, **acceptance-criteria.md**, in the same folder. That file preserves the full authoritative wording.

## Active items

Dependencies are the original item dependencies from backlog-v1.json. The milestone is where the item is completed.

| ID | Title | Priority | Milestone | Dependencies |
|---|---|---|---|---|
| PDF-01 | Detect and configure system Quarto in Distrobox | P0 | M0 | None |
| CIT-01 | Inline parenthetical citation autocomplete | P0 | M2a; CIT-01.AC8 in M2b; CIT-01.AC1 in M4 | CORE-02, CORE-05, LIB-05, LIB-08, CORE-10 |
| CORE-10 | Shared RTL and mixed-direction editing foundation | P0 | M2a (partial work: M1); CORE-10.AC15 in M2b | CORE-02 |
| CIT-03 | In-flow locators, prefixes, and suffixes | P0 | M2b | CIT-01, CORE-10, CORE-01 |
| PDF-11 | RTL Typst PDF output and fonts | P0 | M2b | CORE-10, PDF-01, CORE-01 |
| CORE-11 | Ask before running code in unfamiliar files | P0 | M2b | PDF-10, PDF-12, CORE-10 |
| CORE-01 | Lossless, minimal-diff .qmd serializer | P0 | M3 (partial work: M1) | None |
| CORE-02 | Quarto-aware parsing and opaque preservation | P0 | M3 (partial work: M1) | CORE-01 |
| CORE-03 | Create, open, and save local documents | P0 | M3 (partial work: M1) | CORE-01, CORE-02, CORE-10 |
| CORE-04 | Visual and source editing modes | P0 | M3 | CORE-01, CORE-02, CORE-05, CORE-10 |
| CORE-05 | Unified undo and redo | P0 | M3 (partial work: M1, M2a) | CORE-01 |
| CORE-06 | Minimal front-matter metadata editing | P0 | M3 (partial work: M2a) | CORE-01, CORE-02, CORE-10 |
| LIB-01 | Global canonical CSL-JSON library storage | P0 | M4 (partial work: M2a) | None |
| LIB-02 | Import RIS files | P0 | M4 | LIB-01, LIB-05 |
| LIB-04 | Import CSL-JSON | P0 | M4 | LIB-01, LIB-05 |
| LIB-05 | Stable generated citekeys | P0 | M4 (partial work: M2a) | LIB-01 |
| LIB-07 | Generate cited-subset CSL-JSON bibliography | P0 | M4 (partial work: M2a) | LIB-01, LIB-05 |
| LIB-08 | Attach the project bibliography on first citation | P0 | M4 (partial work: M2a) | CORE-06, LIB-07, CORE-10, CORE-01 |
| LIB-09 | Duplicate detection during import | P0 | M4 | LIB-01, LIB-05 |
| PDF-02 | One-click Typst PDF render | P0 | M4 (partial work: M2b) | CORE-03, PDF-01, LIB-07, PDF-11, CORE-10, CORE-01 |
| FMT-01 | Inline Markdown input rules | P0 | M5 | CORE-02, CORE-05, CORE-10 |
| FMT-02 | Block Markdown input rules | P0 | M5 | CORE-02, CORE-05, CORE-10 |
| FMT-03 | Keyboard formatting shortcuts | P0 | M5 | CORE-02, CORE-05, CORE-10 |
| FMT-04 | Slash command menu | P0 | M5 | CORE-02, CORE-05, CORE-10 |
| FMT-05 | Paste URLs as links | P1 | M5 | CORE-02, CORE-05, CORE-10 |
| FMT-06 | Smart paste of Markdown and rich text | P0 | M5 | CORE-02, CORE-05, CORE-10 |
| FMT-07 | Callouts and fenced divs | P0 | M5 | CORE-02, CORE-05, CORE-10 |
| FMT-08 | Code cells and literal code editing | P1 | M5 | CORE-02, CORE-05, CORE-10 |
| FMT-09 | List editing and indentation | P1 | M5 | CORE-02, CORE-05, FMT-02, CORE-10 |
| FMT-12 | Footnotes and inline notes | P0 | M5 | CORE-02, CORE-05, CORE-10 |
| FMT-14 | Project layout extension and Typst filter | P0 | M5L | CORE-01, CORE-10, CORE-06, PDF-02, PDF-11, FMT-07 |
| FMT-16 | Margins, binding, and mirrored pages | P0 | M5L | CORE-01, CORE-10, FMT-14, CORE-06, PDF-11 |
| FMT-17 | Document line spacing | P0 | M5L | CORE-01, CORE-10, FMT-14, CORE-06 |
| FMT-18 | First-line paragraph indents | P0 | M5L | CORE-01, CORE-10, FMT-14, CORE-06, PDF-11 |
| FMT-19 | Direct paragraph alignment and justification | P1 | M5L | CORE-01, CORE-10, FMT-14 |
| FMT-20 | Direct indents, paragraph spacing, and keep-with-next | P1 | M5L | CORE-01, CORE-10, FMT-14 |
| FMT-21 | Named paragraph styles pane | P1 | M5L | CORE-01, CORE-10, FMT-14, CORE-06 |
| FMT-23 | Block quote indentation and spacing | P0 | M5L | CORE-01, CORE-10, FMT-14 |
| FMT-24 | Page numbering with Roman front matter | P0 | M5L | CORE-01, CORE-10, FMT-14, CORE-06, PDF-11 |
| FMT-25 | Running headers and footers | P1 | M5L | CORE-01, CORE-10, FMT-14, CORE-06, FMT-24 |
| FMT-28 | Mixed portrait and landscape sections | P1 | M5L | CORE-01, CORE-10, FMT-14 |
| FMT-29 | Page breaks and section breaks | P1 | M5L | CORE-01, CORE-10, FMT-14, FMT-24, FMT-25 |
| CIT-02 | Narrative citations, name in sentence, and author suppression | P0 | M6 | CIT-01, CIT-08, CIT-03, CORE-10, CORE-01 |
| CIT-05 | Multi-citation grouping and ordering | P0 | M6 | CIT-03, CORE-10, CORE-01 |
| CIT-06 | Live CSL citation preview | P0 | M6 (partial work: M2b) | CORE-02, LIB-07, LIB-08, CORE-10 |
| CIT-08 | Unified reference and cross-reference picker | P0 | M6 | CIT-01, CORE-10, CORE-01 |
| CIT-09 | Inline editing of existing citations | P0 | M6 | CIT-03, CIT-05, CIT-06, CORE-10, CORE-01 |
| CIT-10 | Unresolved citation indicators | P0 | M6 (partial work: M2b) | CIT-06, CORE-10, CORE-01 |
| CIT-12 | Recent citations and ibid | P1 | M6 | CIT-01, CORE-10, CORE-01 |
| PDF-03 | Render progress and cancellation | P1 | M7 | PDF-02, CORE-10 |
| PDF-04 | Render errors mapped to source | P0 | M7 | PDF-02, CORE-04, CORE-10 |
| PDF-05 | Integrated PDF preview pane | P0 | M7 (partial work: M2b) | PDF-02, CORE-10 |
| PDF-06 | Typst template selection | P0 | M7 | CORE-06, PDF-02, CORE-10, CORE-01 |
| PDF-07 | Enforce Pandoc citeproc for Typst | P0 | M7 (partial work: M2b) | PDF-02, LIB-07, CIT-06, CORE-10, CORE-01 |
| PDF-09 | Typst page and font settings | P0 | M7 | CORE-06, PDF-05, CORE-10, CORE-01 |
| PDF-10 | Default R execution and per-document toggle | P0 | M7 (partial work: M2b) | PDF-02, CORE-10 |
| PDF-12 | Live preview of executed R chunks | P0 | M7 (partial work: M2b) | PDF-02, PDF-05, PDF-10 |
| FMT-15 | Page Setup panel | P0 | M7 | CORE-01, CORE-10, FMT-14, CORE-06, PDF-09 |
| FMT-26 | Fonts by document role | P1 | M7 | CORE-01, CORE-10, FMT-14, CORE-06, PDF-11, PDF-09 |
| FMT-27 | University and journal layout templates | P1 | M7 | CORE-01, CORE-10, FMT-14, CORE-06, PDF-06, PDF-07 |
| CIT-11 | Reference list placement and preview | P0 | M8 | CIT-06, FMT-04, CORE-10, CORE-01 |
| LIB-03 | Import and convert BibTeX | P0 | M8 | LIB-01, LIB-05 |
| LIB-10 | Merge duplicate references without breaking citations | P1 | M8 | LIB-01, LIB-05, LIB-09, LIB-07 |
| LIB-11 | Adopt an existing document's bibliography | P0 | M8 | LIB-02, LIB-03, LIB-04, LIB-07, CORE-06, CORE-10, CORE-01 |
| LIB-12 | Browse, create, and edit library references | P0 | M8 | LIB-01, LIB-05, LIB-07, CORE-10 |
| LIB-13 | Qualitative interview and archival sources | P1 | M8 | LIB-01, LIB-12, CORE-10 |
| LIB-15 | Add a reference from a DOI | P1 | M8 | LIB-04, LIB-09, LIB-12, CIT-01, CIT-03, CORE-10, CORE-01 |
| LIB-16 | Bibliographic completeness validation | P0 | M8 | LIB-01 |
| FMT-30 | Bibliography hanging indent and spacing | P0 | M8 | CORE-01, CORE-10, FMT-14, CORE-06, CIT-11, LIB-07, PDF-07, PDF-11 |
| CIT-07 | Citation style selection | P0 | M9 | CORE-06, CIT-06, CORE-10, CORE-01 |
| FMT-10 | Pipe table editing | P1 | M10 | CORE-02, CORE-05, CORE-10 |
| FMT-11 | Images, captions, and image paste | P1 | M10 | CORE-02, CORE-05, CORE-03, CORE-10 |
| CORE-07 | Crash recovery | P1 | M10 | CORE-03, CORE-10, CORE-01 |
| CORE-08 | External file change detection | P1 | M10 (partial work: M1) | CORE-03, CORE-05, CORE-10, CORE-01 |
| CORE-09 | Find and replace in the document | P1 | M10 | CORE-04, CORE-10, CORE-01 |
| FMT-13 | Inline and display math | P2 | Deferred | CORE-02, CORE-05, CORE-10 |
| LIB-06 | Optional BibLaTeX export | P2 | Deferred | LIB-01, LIB-05 |
| LIB-14 | Portable project reference package | P2 | Deferred | LIB-01, LIB-05, LIB-07, LIB-08, LIB-13, CORE-10 |
| PDF-08 | Secondary export formats | P2 | Deferred | PDF-02, PDF-04, CORE-10 |
| FMT-22 | Save and reuse project style sets | P2 | Deferred | CORE-01, CORE-10, FMT-14, CORE-06, FMT-21, PDF-06 |

## Merged item: CIT-04

**CIT-04 — Suppress author in parenthetical citations** (Toggle author suppression inline using the Pandoc -@ form.) is merged into CIT-02. It is not an active item and is not counted among the 80.

Its five criteria are still marked active in the source JSON, but they belong to the merged item and are not separate requirements. Their behavior is covered by CIT-02.AC5 and CIT-02.AC6.

- ~~CIT-04.AC1~~ (merged into CIT-02; historical): Typing [-@, selecting Smith, and typing ] saves [-@smith2020].
- ~~CIT-04.AC2~~ (merged into CIT-02; historical): With the caret inside [@smith2020, p. 12], the inline action "Hide author" changes it to [-@smith2020, p. 12]; applying it again restores the original form.
- ~~CIT-04.AC3~~ (merged into CIT-02; historical): In [@knuth1984; @smith2020], hiding the author of the second source changes only that source, producing [@knuth1984; -@smith2020].
- ~~CIT-04.AC4~~ (merged into CIT-02; historical): In Chicago author-date, [-@smith2020] previews as (2020).
- ~~CIT-04.AC5~~ (merged into CIT-02; historical): A narrative citation @smith2020 does not offer the hide-author action.

Citations to the covering criteria:

- CIT-02.AC5: Typing [-@, selecting Smith, and typing ] saves [-@smith2020]. In [@knuth1984; @smith2020], the inline action Hide author on the second source produces [@knuth1984; -@smith2020]; applying it again restores the original, and with Chicago author-date [-@smith2020] previews as (2020).
- CIT-02.AC6: Selecting [@smith2020, p. 12] and choosing the inline action Name in sentence saves @smith2020 [p. 12]; choosing the reverse action restores [@smith2020, p. 12]. Grouped citations offer only parenthetical editing, and narrative citations do not offer Hide author. After a narrative citation, typing [p. 12] saves @smith2020 [p. 12].

## Deferred P2 items

These five items are P2 and are not scheduled in v1. Do not implement them unless Noam asks. Their criteria are listed in the appendix under "Deferred".

| Item | Title | Active criteria | Reason |
|---|---|---|---|
| FMT-13 | Inline and display math | FMT-13.AC1, FMT-13.AC2, FMT-13.AC3, FMT-13.AC4, FMT-13.AC5, FMT-13.AC6, FMT-13.AC7, FMT-13.AC8 | P2: inline and display math. Existing math remains preserved as source. |
| FMT-22 | Save and reuse project style sets | FMT-22.AC1, FMT-22.AC2, FMT-22.AC3, FMT-22.AC4, FMT-22.AC5, FMT-22.AC6, FMT-22.AC7, FMT-22.AC8 | P2: save and reuse project style sets. |
| LIB-06 | Optional BibLaTeX export | LIB-06.AC1, LIB-06.AC2, LIB-06.AC3, LIB-06.AC4, LIB-06.AC5, LIB-06.AC6, LIB-06.AC7 | P2: optional BibLaTeX export. |
| LIB-14 | Portable project reference package | LIB-14.AC2, LIB-14.AC3, LIB-14.AC4, LIB-14.AC5, LIB-14.AC6, LIB-14.AC7, LIB-14.AC8 | P2: portable project reference package. |
| PDF-08 | Secondary export formats | PDF-08.AC1, PDF-08.AC2, PDF-08.AC3, PDF-08.AC4, PDF-08.AC5, PDF-08.AC6, PDF-08.AC7 | P2: secondary HTML, Word, and LaTeX exports. |

Unplaced items: none. Scheduled: 75. Deferred: 5. CIT-04 is merged into CIT-02.

## Retired acceptance criteria (18) — do not implement or cite

| Retired AC ID | Retirement reason |
|---|---|
| ~~LIB-01.AC1~~ | Canonical RIS record syntax was replaced by a global CSL-JSON library requirement. |
| ~~LIB-01.AC2~~ | The original RIS field-preservation check was replaced by the structure of the global CSL-JSON store. |
| ~~LIB-01.AC3~~ | RIS syntax validation was replaced by structural validation of CSL-JSON records. |
| ~~LIB-07.AC2~~ | Mapping RIS types to CSL types was replaced by copying records directly from the CSL-JSON library. |
| ~~LIB-10.AC4~~ | Render-only alias resolution was replaced by exporting cited aliases for standalone rendering. |
| ~~LIB-14.AC1~~ | The portable package no longer includes a separate canonical RIS copy. |
| ~~PDF-01.AC1~~ | Cross-platform detection from PATH or a selected path was replaced by PATH detection for system Quarto inside Distrobox. |
| ~~PDF-01.AC2~~ | This position previously described the missing-Quarto message. |
| ~~PDF-01.AC3~~ | This position previously checked Typst availability. |
| ~~PDF-01.AC4~~ | This position previously handled invalid executable paths. |
| ~~PDF-07.AC2~~ | Stopping a render on incompatible native Typst citations was replaced by applying Pandoc citeproc for that render. |
| ~~PDF-07.AC4~~ | Retaining native Typst citations for existing documents was replaced by deferring native Typst citations. |
| ~~PDF-10.AC1~~ | The initial trust prompt was replaced by default R execution and the separate CORE-11 consent flow. |
| ~~PDF-10.AC2~~ | Disabling execution through the initial prompt was replaced by a per-document execution toggle. |
| ~~PDF-10.AC3~~ | Remembering project trust was replaced by storing the execution toggle in app-side state. |
| ~~PDF-10.AC4~~ | Skipping the trust prompt for documents without code was replaced by re-enabling execution. |
| ~~PDF-10.AC5~~ | Canceling the initial trust prompt was replaced by requirements for side-effect-free execution toggling. |
| ~~FMT-30.AC2~~ | Relied on a generic filter or #show bibliography approach; verification render showed #show bibliography never fires under citeproc, replaced by FMT-30.AC9-AC10 (post-quarto filter on the #refs div). |

## Bookkeeping note

**Bookkeeping in the backlog files.** The ac-id-map header says 17 criteria are retired, but the JSON has 18. FMT-30.AC2 is listed in the map as both new and retired. 21 items carry resolved:citeproc, not 20; LIB-12 is the extra one. The JSON is authoritative: 18 retired.

## Item descriptions

- **CIT-01 — Inline parenthetical citation autocomplete** (P0, M2a): Open a non-modal library search when the user types [@ and insert the selected source as a parenthetical citation.
- **CIT-02 — Narrative citations, name in sentence, and author suppression** (P0, M6): Insert narrative citations with @ and switch inline between narrative, parenthetical, and suppressed-author forms.
- **CIT-03 — In-flow locators, prefixes, and suffixes** (P0, M2b): Allow page numbers and other citation details to be typed without leaving the citation.
- **CIT-05 — Multi-citation grouping and ordering** (P0, M6): Build and rearrange groups of citations inside one pair of brackets.
- **CIT-06 — Live CSL citation preview** (P0, M6): Render citations in the visual editor using the document's chosen citation style.
- **CIT-07 — Citation style selection** (P0, M9): Choose a bundled or custom CSL style and apply it consistently to the editor and PDF.
- **CIT-08 — Unified reference and cross-reference picker** (P0, M6): Show bibliographic references and document cross-reference labels together in one @ picker while preserving their distinct types.
- **CIT-09 — Inline editing of existing citations** (P0, M6): Edit or remove an existing citation through a small non-modal editor attached to it.
- **CIT-10 — Unresolved citation indicators** (P0, M6): Mark citations that cannot be resolved to a library record or project bibliography.
- **CIT-11 — Reference list placement and preview** (P0, M8): Insert and preview the document's reference list at a chosen location.
- **CIT-12 — Recent citations and ibid** (P1, M6): Rank recently cited references first and let the user repeat the last cited work inline.
- **FMT-01 — Inline Markdown input rules** (P0, M5): Convert typed inline Markdown into bold, italic, strikethrough, and code formatting.
- **FMT-02 — Block Markdown input rules** (P0, M5): Turn typed block prefixes into headings, lists, block quotes, and code blocks.
- **FMT-03 — Keyboard formatting shortcuts** (P0, M5): Apply common formatting with standard desktop keyboard shortcuts.
- **FMT-04 — Slash command menu** (P0, M5): Open a searchable inline menu of formatting and Quarto insertion commands by typing /.
- **FMT-05 — Paste URLs as links** (P1, M5): Turn a pasted URL into a link on selected text or preserve it as a plain URL.
- **FMT-06 — Smart paste of Markdown and rich text** (P0, M5): Paste Markdown and sanitized rich text while preserving Quarto syntax and existing document formatting.
- **FMT-07 — Callouts and fenced divs** (P0, M5): Insert, display, and edit Quarto callouts and fenced divs visually.
- **FMT-08 — Code cells and literal code editing** (P1, M5): Edit executable code cells, static code blocks, and raw blocks without applying prose formatting.
- **FMT-09 — List editing and indentation** (P1, M5): Provide notes-app behavior for creating, nesting, and ending list items.
- **FMT-10 — Pipe table editing** (P1, M10): Insert and edit simple tables with inline row and column controls.
- **FMT-11 — Images, captions, and image paste** (P1, M10): Insert local images by pasting or dropping files and set captions and cross-reference labels.
- **FMT-12 — Footnotes and inline notes** (P0, M5): Create and edit footnotes used for interview notes and explanatory commentary.
- **FMT-13 — Inline and display math** (P2, Deferred): Insert and visually preview inline and display equations.
- **LIB-01 — Global canonical CSL-JSON library storage** (P0, M4): Persist every reference in one global library shared by all projects, using validated CSL-JSON as the single source of bibliographic data. LIB-16 enforces bibliographic completeness checks on every write path.
- **LIB-02 — Import RIS files** (P0, M4): Import one or more RIS files and report invalid or unsupported records without discarding valid data.
- **LIB-03 — Import and convert BibTeX** (P0, M8): Convert BibTeX and BibLaTeX entries into records in the global canonical CSL-JSON library.
- **LIB-04 — Import CSL-JSON** (P0, M4): Validate and import CSL-JSON reference arrays into the global canonical CSL-JSON library.
- **LIB-05 — Stable generated citekeys** (P0, M4): Assign each library record a permanent unique citation key hidden from the normal interface.
- **LIB-06 — Optional BibLaTeX export** (P2, Deferred): Export the global canonical CSL-JSON library to BibLaTeX only when the user explicitly requests an interoperability export.
- **LIB-07 — Generate cited-subset CSL-JSON bibliography** (P0, M4): Generate one deterministic CSL-JSON bibliography per project containing only the references cited by that project's documents, drawing them from the global library.
- **LIB-08 — Attach the project bibliography on first citation** (P0, M4): Connect a document to its generated CSL-JSON bibliography when the user inserts the first citation.
- **LIB-09 — Duplicate detection during import** (P0, M4): Detect likely duplicate references before adding imported records.
- **LIB-10 — Merge duplicate references without breaking citations** (P1, M8): Merge selected duplicate records, update derived CSL-JSON, and keep all existing citations resolving.
- **LIB-11 — Adopt an existing document's bibliography** (P0, M8): Import the bibliography of an existing Quarto document into the global CSL-JSON library and optionally switch the document to its project's generated CSL-JSON without changing its citations.
- **LIB-12 — Browse, create, and edit library references** (P0, M8): Manage individual references in a library panel and update the derived CSL-JSON bibliography after edits.
- **LIB-13 — Qualitative interview and archival sources** (P1, M8): Store interviews, personal communications, and archival material as citeable library references.
- **LIB-14 — Portable project reference package** (P2, Deferred): Export a portable project containing the cited CSL-JSON references needed to reproduce its documents.
- **LIB-15 — Add a reference from a DOI** (P1, M8): Look up a DOI entered in the library or pasted into an inline citation, and store the resulting reference in the global CSL-JSON library.
- **LIB-16 — Bibliographic completeness validation** (P0, M8): Check required bibliographic fields for each CSL-JSON reference type on every library write and flag incomplete records without discarding them.
- **PDF-01 — Detect and configure system Quarto in Distrobox** (P0, M0): Detect and validate the system Quarto installation inside Distrobox; v1 uses that installation and bundles no Quarto runtime.
- **PDF-02 — One-click Typst PDF render** (P0, M4): Render the current document to PDF through Typst with one button or keyboard shortcut, refreshing the generated CSL-JSON bibliography first.
- **PDF-03 — Render progress and cancellation** (P1, M7): Show render progress and allow cancellation without damaging the last successful PDF.
- **PDF-04 — Render errors mapped to source** (P0, M7): Display rendering errors and warnings with links to the relevant .qmd content.
- **PDF-05 — Integrated PDF preview pane** (P0, M7): Show the rendered PDF beside the editor with navigation and refresh controls.
- **PDF-06 — Typst template selection** (P0, M7): Choose the default Quarto Typst layout or an installed Typst-based template.
- **PDF-07 — Enforce Pandoc citeproc for Typst** (P0, M7): Ensure Typst documents use Pandoc citeproc with the project's CSL-JSON bibliography; native Typst citations remain deferred until upstream support for CSL-JSON ships.
- **PDF-08 — Secondary export formats** (P2, Deferred): Export documents to HTML, Word, and PDF through LaTeX as secondary options.
- **PDF-09 — Typst page and font settings** (P0, M7): Edit common Typst layout settings without requiring manual YAML changes.
- **PDF-10 — Default R execution and per-document toggle** (P0, M7): Run R chunks by default in live preview and provide a per-document toggle to disable execution.
- **PDF-11 — RTL Typst PDF output and fonts** (P0, M2b): Render Hebrew and Arabic documents to Typst PDF with consistent direction, fonts, shaping, and bilingual citations.
- **PDF-12 — Live preview of executed R chunks** (P0, M7): Show R chunk execution progress and errors, allow cancellation, and display generated figures and tables in the live preview.
- **CORE-01 — Lossless, minimal-diff .qmd serializer** (P0, M3): Preserve the original source of every unchanged part of a .qmd file and rewrite only the ranges the user edits.
- **CORE-02 — Quarto-aware parsing and opaque preservation** (P0, M3): Parse Pandoc Markdown and Quarto constructs into the editor model while keeping unsupported constructs as intact raw nodes.
- **CORE-03 — Create, open, and save local documents** (P0, M3): Create, open, save, and save-as .qmd documents through the Tauri desktop app.
- **CORE-04 — Visual and source editing modes** (P0, M3): Let the user switch between the visual editor and a raw .qmd source editor.
- **CORE-05 — Unified undo and redo** (P0, M3): Provide document undo and redo with sensible grouping for editor actions.
- **CORE-06 — Minimal front-matter metadata editing** (P0, M3): Edit common document settings while preserving YAML formatting and comments.
- **CORE-07 — Crash recovery** (P1, M10): Keep recoverable local snapshots of unsaved documents without rewriting the .qmd file itself.
- **CORE-08 — External file change detection** (P1, M10): Detect changes made to an open .qmd file outside the editor and prevent silent overwrites.
- **CORE-09 — Find and replace in the document** (P1, M10): Find and replace text in visual mode, with access to raw source matches.
- **CORE-10 — Shared RTL and mixed-direction editing foundation** (P0, M2a): Provide shared Hebrew and Arabic direction detection, manual direction overrides, bidirectional cursor behavior, and popup positioning.
- **CORE-11 — Ask before running code in unfamiliar files** (P0, M2b): Pause code execution when opening a document not authored in this app and remember the user's choice for that file during the current session.
- **FMT-14 — Project layout extension and Typst filter** (P0, M5L): Ship paragraph and page layout as a project-local Quarto extension whose Lua filter translates standard div classes and attributes for Typst.
- **FMT-15 — Page Setup panel** (P0, M7): Provide a Page Setup panel, reusing the existing PDF-09 settings controls, that writes standard Quarto YAML for document layout.
- **FMT-16 — Margins, binding, and mirrored pages** (P0, M5L): Configure page margins and mirrored inside and outside margins for left- or right-bound documents.
- **FMT-17 — Document line spacing** (P0, M5L): Set single, 1.5, or double line spacing for the document through standard Quarto YAML.
- **FMT-18 — First-line paragraph indents** (P0, M5L): Set the first-line indent of the default body style and allow individual paragraphs to override it.
- **FMT-19 — Direct paragraph alignment and justification** (P1, M5L): Apply direct alignment to selected paragraphs using logical start, center, end, and justified settings.
- **FMT-20 — Direct indents, paragraph spacing, and keep-with-next** (P1, M5L): Apply direct start and end indents, spacing before and after, and keep-with-next settings to selected paragraphs.
- **FMT-21 — Named paragraph styles pane** (P1, M5L): Let users apply and edit named paragraph styles as the primary way to format paragraphs.
- **FMT-22 — Save and reuse project style sets** (P2, Deferred): Export and import reusable sets of named paragraph styles across projects.
- **FMT-23 — Block quote indentation and spacing** (P0, M5L): Set block quote indentation, line spacing, and spacing before and after quotes. Individual quotes can store indent-start as a direct-formatting attribute on their wrapper.
- **FMT-24 — Page numbering with Roman front matter** (P0, M5L): Configure page-number styles and positions and switch from Roman-numbered front matter to Arabic-numbered main text.
- **FMT-25 — Running headers and footers** (P1, M5L): Add and edit running headers and footers through document metadata and the project layout extension.
- **FMT-26 — Fonts by document role** (P1, M7): Choose font families and sizes for body text, headings, footnotes, captions, code, and mathematics.
- **FMT-27 — University and journal layout templates** (P1, M7): Apply university and journal templates through Quarto format extensions or metadata files without changing document body text.
- **FMT-28 — Mixed portrait and landscape sections** (P1, M5L): Place selected content on landscape pages within a portrait document and restore the previous orientation afterward.
- **FMT-29 — Page breaks and section breaks** (P1, M5L): Insert page breaks and section breaks that change layout settings for a bounded section.
- **FMT-30 — Bibliography hanging indent and spacing** (P0, M8): Configure the hanging indent and spacing of the rendered bibliography, extending the reference-list placement and preview provided by CIT-11. The document-level override for an individual document is stored under editor-layout in its front matter.
