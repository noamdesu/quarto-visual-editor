Status: APPROVED by Noam Sellam, 2026-12-30. Coding agents may proceed, halting for review after M2b and at every milestone after that.

Amended 2026-12-30, approved by Noam Sellam: Quarto 2 is the target runtime. See Amendment 1 in runtime-pin.md.

Sibling files: milestones.md (all 13 milestones, their items, entry and exit criteria, tests and review stops); locked-decisions.md (locked decisions and hard constraints); backlog-summary.md (all 80 active backlog items, the CIT-04 merge, deferred items and retired criteria); bundle-format.md (.qmd output, round-trip rules, project layout and filters); ime-criteria.md (CORE-10 and IME composition); runtime-pin.md (runtime versions and environment); acceptance-criteria.md (complete text of every acceptance criterion).

# Citation and library model

Repackaged from the Quarto Visual Editor executable specification, version 1.0, 2026-12-30 (plan revision 5.1, backlog v1), using the bundle state updated at 12:25 on 2026-12-30. No decision, criterion or backlog content was changed. References such as "section 5.4" inside quoted text refer to sections of that source specification; their content is reproduced in this set of files. Evidence paths are provenance only; nothing in the original archive is needed.

## Citation and library decisions

> 1. Citations are formatted by Quarto 2's built-in citation processor, and CSL-JSON is the canonical library format. Typst-native citations are deferred until upstream CSL-JSON support ships. BibLaTeX export is optional at P2 (LIB-06).
>
>
> 2. There is one global library store. Each project gets a CSL-JSON bibliography containing only the cited subset. It's written on save and refreshed at render, so the .qmd renders with plain `quarto render` outside the app.
>

Typst-native citations are deferred until upstream Typst support for CSL-JSON ships. BibLaTeX export remains optional at P2 (LIB-06, deferred).

## Default citation style and other pending decisions

- **Default citation style.** The v1 default citation style is pending your decision (CIT-07, M9; non-blocking). The M2b test pins Chicago author-date with an explicit csl: in the test fixture only.
- **Zotero.** Zotero sync versus RIS-import-only is pending (non-blocking). If you choose Zotero sync, M4 adds sync on import and M8 adds library synchronization. RIS import stays available.
- **RStudio counts.** All RStudio keystroke counts are reconstructed, not measured. You will measure the core citation flow yourself, and your number will replace the reconstructed one. The blocking target for this editor stays at 9 keystrokes or fewer with no modal.

## Citeproc pipeline

- All v1 Typst citations use **Pandoc citeproc** (citeproc: true), with **CSL-JSON** as the canonical bibliography. Inline previews and PDFs use the same CSL rules. Typst-native citation processing is deferred until upstream Typst support for CSL-JSON ships.
- In M1, M2a, M2b, and M3, new documents use format: typst and citeproc: true. On the first citation, attach the CSL-JSON bibliography and make sure citeproc: true is in effect, with a minimal metadata patch. If an existing document explicitly selects another processor, show an inline warning and an undoable action to switch.
- In M4, M6, and M7, generate and refresh the cited-subset CSL-JSON, keep live previews matching citeproc, and check citeproc: true for default and custom Typst templates.
- In M8, M9, and the deferred exports, merges, adoption, reference lists, style switching, and later exports use citeproc.
- A missing citation renders as (X?). Show an editor warning, and let the render finish successfully.
- The 21 items marked resolved:citeproc in the backlog use citeproc: CIT-02, CIT-03, CIT-05, CIT-06, CIT-07, CIT-09, CIT-11, CIT-12, LIB-06, LIB-07, LIB-08, LIB-10, LIB-11, LIB-12, LIB-14, PDF-02, PDF-06, PDF-07, PDF-08, PDF-11, CORE-03.
- **Inline flow:** typing [@ opens the non-modal picker next to the caret (CIT-01). After the user selects a source, typing continues in the same inline input, where a bare number such as 45 becomes the locator (CIT-03). The saved form is Pandoc citation syntax, for example [@said1978, p. 45].

## Library and RIS model

- **One global library** stores canonical **CSL-JSON** records. RIS and BibTeX are import formats only. A separate identity sidecar stores internal record identity and legacy keys. The search index can be rebuilt from the library.
- **Cited subset per project:** each project gets one CSL-JSON file holding only the union of references cited by that project's documents. A standalone document is its own project. Write the file on save, and refresh it before every render. Leave out unused records and private notes. Recompute across all known documents in the project, so that saving one document keeps the others' citations. Use relative paths in the .qmd. Never overwrite a bibliography the user wrote.
- **Citekeys** are generated, stable, and hidden from the user interface (LIB-05).
- **Completeness validation (LIB-16)** runs on every library write path: RIS, BibTeX, and CSL-JSON import, manual entry, DOI lookup, and edits. Required fields by type:
  - Book: author or editor, title, issued year, publisher.
  - Article-journal: author, title, container-title, issued year, and volume or page.
  - Chapter: author, title, container-title, editor, issued year, publisher.
  - Thesis and report: author, title, issued year, publisher.
  - Webpage: title, URL, and author or publisher.
  - Article-newspaper and article-magazine: title, container-title, and issued year or accessed date.
  - Other CSL types: at least title.
  - Null values, empty arrays, and whitespace-only strings count as missing. Hebrew and Arabic values count as filled.
  - Incomplete records are saved and flagged, with each missing field shown inline. They are never dropped.
- M2a uses read-only seeded CSL-JSON records behind the library adapter. M4 replaces them with the global library.

- **Project bibliography filename:** a Quarto project uses one shared bibliography at its root, named after the project directory, such as `project.references.json`. A standalone `paper.qmd` uses `paper.references.json` (LIB-07.AC10).
- **RIS import:** one or more RIS files are imported into the global CSL-JSON library. Unknown RIS tags are retained in custom metadata, and the original RIS file is not modified. Invalid or unsupported records are reported without discarding valid data. Incomplete records are saved and flagged. The full RIS import criteria are under LIB-02 below.
- **Existing user bibliographies:** never overwritten. Switching an existing document to the generated bibliography requires explicit confirmation (LIB-11.AC4).
- The filenames of the global library and its identity sidecar: not specified in the spec.

## Inline trigger and locator flow

**Amendment 2 (approved by Noam Sellam, 2027-01-02):** the picker also opens with `[[`, which is the trigger the app teaches, and with `\\`. Wherever a criterion says `[@`, all three apply. The file still holds the standard form. Reasons are in `docs/adr/0001-writers-never-need-markdown.md`.

Target: insert "(Said 1978, 45)" in **9 keystrokes or fewer, with no modal dialog, and focus never leaving the line**. This is blocking (CIT-01, CIT-03).

- CIT-01.AC1: Typing [@ followed by smi shows a dropdown containing library entries whose author or title matches 'smi' within 150 ms on a 10,000-entry library; the same parenthetical picker opens when the user presses Shift+Cmd/Ctrl+F8. Selecting the Smith fixture and pressing Enter again completes [@smith2020].
- CIT-01.AC2: The dropdown displays author, year, and title, never the citekey; it appears next to the caret without a modal backdrop, and document focus remains on the current line. Enter or Tab selects the highlighted entry and leaves the citation active on that line for optional details; the user is never asked to choose or edit a citation ID.
- CIT-01.AC6: Typing ] after selecting a source completes the citation and places the caret after the closing bracket; if no results match, the dropdown shows an inline empty state.
- CIT-01.AC7: RTL: In Hebrew and Arabic paragraphs, typing [@ or pressing the citation shortcut opens the picker with its right edge at the visual caret. Searching כהן, כֹּהֵן, محمد, or محمـد returns the corresponding unpointed or pointed records; results isolate Hebrew, Arabic, and Latin names, keep focus on the document line, and remain inside the viewport near its left edge.
- CIT-03.AC1: Immediately after selecting a source, the user continues typing in the same inline input on the document line; with Smith selected, typing , p. 12] saves [@smith2020, p. 12].
- CIT-03.AC2: After selecting the Said 1978 fixture, typing the bare number 45 and pressing Enter saves [@said1978, p. 45]. Typing p.45, pp. 33-35, chap. 2, chapter 4, l. 10, or sec. 4 saves the entered locator text without losing its label.
- CIT-03.AC3: Typing [see @, selecting Smith, and then typing , p. 12, emphasis added] saves [see @smith2020, p. 12, emphasis added]; pressing Alt+Enter while composing toggles an inline prefix input on the same document line, and entering see there produces the same prefix without moving focus out of the document.
- CIT-03.AC4: Inserting (Said 1978, 45) with Shift+Cmd/Ctrl+F8, said, Enter, 45, Enter takes exactly 9 keystrokes; the formatted citation updates while the locator is entered, and document focus never leaves the current line.
- CIT-03.AC5: Completing a citation returns directly to writing; Escape during detail entry closes suggestions while retaining the entered text.
- CIT-03.AC6: RTL: In a Hebrew paragraph, entering ע׳ 45, and in an Arabic paragraph entering ص ٤٥, saves each locator exactly as entered and previews it after the source in RTL reading order. Typing the Hebrew prefix ראו or Arabic prefix انظر preserves logical input order; Left/Right and Shift selection within the active locator follow CORE-10.

The exact 9-keystroke sequence: Shift+Cmd/Ctrl+F8 (1), **said** (4), Enter (1), **45** (2), Enter (1) = 9.

During IME composition, the citation picker does not open when the composing text contains the citation trigger or the bracketed citation trigger (CORE-10.AC12).

## Hanging-indent filter (FMT-30, M8)

- **Bibliography hanging indent (FMT-30):** the extension ships a Lua filter registered at: post-quarto, following the verified hang2.lua. For Typst only, it inserts #set par(hanging-indent: <value>, first-line-indent: 0em) as the first block inside an existing #refs div. If there is no #refs div but the document has citations, it appends an empty #refs div holding that rule, which citeproc then fills. A document with no citations gets no added #refs. The added #refs exists only at render time and is never written to the .qmd. Do not use #show bibliography, which never fires under citeproc.
- **Filter order:** the layout filter, the hanging-indent filter, and the RTL direction filter must work together. Check per-paragraph and per-entry direction on layout fixtures.

**hang2.lua** — provenance: evidence/citeproc-hanging-indent/hang2.lua. Verified test filter; the production filter parameterizes the hanging-indent value.

````lua
-- Typst only: ensure a #refs div exists and starts with a hanging-indent rule.
-- Citeproc runs after Lua filters and fills an existing #refs div in place.
local RULE = '#set par(hanging-indent: 1.5em, first-line-indent: 0em)'
function Pandoc(doc)
  if not quarto.doc.is_format('typst') then return nil end
  local found = false
  doc.blocks = doc.blocks:walk({ Div = function(el)
    if el.identifier == 'refs' then
      found = true
      el.content:insert(1, pandoc.RawBlock('typst', RULE))
      return el
    end
  end })
  local has_cite = false
  doc.blocks:walk({ Cite = function() has_cite = true end })
  if not found and has_cite then
    doc.blocks:insert(pandoc.Div({ pandoc.RawBlock('typst', RULE) }, pandoc.Attr('refs')))
  end
  return doc
end
````

### Hanging-indent registration example

````yaml
format:
  typst:
    citeproc: true
    filters:
      - path: hang2.lua
        at: post-quarto
````

**Bibliography hanging indent under citeproc** — evidence/citeproc-hanging-indent/

| File | What it shows |
|---|---|
| t.qmd, t.typ | Baseline with citeproc: true and an explicit #refs div, no filter. The .typ has no hanging-indent rule. |
| t2.qmd, t2.typ | hang.lua registered at: post-quarto with an explicit #refs div: the rule #set par(hanging-indent: 1.5em, first-line-indent: 0em) is the first block inside the refs block. |
| t3.qmd, t3.typ | hang.lua with no explicit #refs (automatic bibliography): no rule appears, because hang.lua only handles an existing #refs div. |
| hang2.lua | The verified filter. It puts the rule first inside an existing #refs div, or, when there is no #refs but the document has citations, appends an empty #refs div holding the rule, which citeproc fills. |
| t4.qmd, t4.typ, pg4-1.png | hang2.lua, automatic bibliography: the rule is present, and the PDF shows the hanging indent. |
| t5.qmd, t5.typ | hang2.lua, explicit ::: {#refs}: the rule is present. |
| t6.qmd, t6.typ | hang2.lua, no citations: no refs block and no rule. |
| pg-1.png, pg2-1.png | Filter off (no hanging indent) and filter on (hanging indent). |
| t.typ to t5.typ | The citation renders as (Said 1978, 45) through Pandoc citeproc and Typst. |

Conclusion: #show bibliography does not apply to citeproc output. The hanging indent needs the post-quarto filter on the #refs div. The RTL hanging-indent case (English and Hebrew entries in one bibliography) was not part of this render.

**FMT-30.AC9 wording (resolved, not a conflict).** For Typst output, Pandoc citeproc runs after every Lua filter, including filters registered at: post-quarto. So the post-quarto registration and the statement that filters run before citeproc are both true, and this is exactly why hang2.lua inserts the #refs div itself.

## RTL citeproc findings

****RTL citeproc. Closed (2026-12-30).** Latin citations in Hebrew and Arabic paragraphs render correctly as isolated LTR runs; the English bibliography entry in an RTL document needs the Typst show-rule direction fix, which was verified (evidence/rtl-citeproc/). Explicit dir overrides are handled by rtl-direction2.lua; see item 14 (closed).**

**RTL Typst output** — evidence/rtl-test/ (findings in friction-addendum.md, section 3c)

- lang: he and lang: ar give RTL body text without extra setup. Quarto writes lang into the Typst, but dir: rtl does not change the generated Typst.
- Hebrew renders in Libertinus Serif without font setup. Arabic letters join correctly, but Arabic fell back to an unsuitable display font ("Oi"), or to DejaVu Sans Mono with system fonts ignored. Typst has no built-in Arabic font, so Arabic needs an explicit font or fallback.
- In a mixed document, the RTL base direction is applied to English paragraphs and English bibliography entries, and their final periods move to the left. Per-paragraph and per-entry direction is needed.

**RTL citeproc, verified 2026-12-30** — evidence/rtl-citeproc/ (FINDINGS.md)

- Fixtures: citeproc: true, CSL-JSON bibliography, Chicago author-date (18th edition). Hebrew (lang: he, Noto Serif Hebrew) and Arabic (lang: ar, Noto Naskh Arabic), each with a Latin citation mid-sentence and Hebrew-author and Arabic-author citations at sentence end, plus English, Hebrew, and Arabic bibliography entries.
- Body citations are correct without any filter, in both languages: "(Said 1978, p. 45)" is an isolated LTR run, parentheses are mirrored correctly, the comma and locator stay inside, and the sentence-final period sits at the left RTL end (he-before-1.png, ar-before-1.png, crop-he-before-1.png, crop-ar-before-1.png). Chicago prints "p. 45" when lang is he or ar, and "45" with no lang.
- What breaks: without a direction filter, the English bibliography entry in an RTL document is laid out RTL, with its final period to the left of "Said". In an LTR document, the continuation line of a Hebrew entry is placed on the left (en-plain-1.png).
- What fixes it: Lua filters run before citeproc, even at post-quarto, so they cannot rewrite generated entries. rtl-direction.lua (post-quarto) injects Typst show rules (rtl-direction.typ), as hang2.lua injects its rule. A `#show par` rule sets each paragraph direction from its first strong character. A `#show block` rule does the same for each citeproc entry, which is a block labelled `<ref-ID>`, and aligns it right for RTL or left for LTR. Result: the English entry is LTR with its period on the right, and the Hebrew and Arabic entries stay RTL (he-lua-1.png, ar-lua-1.png, crop-he-after-1.png, crop-ar-after-1.png, crop-en-1.png). The include-before-body variant gives identical word positions (he-after, ar-after).
- `align(start)` is wrong for entries: start follows the surrounding direction, so in an LTR document it left-aligned the continuation line of a Hebrew entry. Align to the entry's own direction instead.
- Limit: explicit `dir` overrides on divs are dropped by the Pandoc Typst writer, and the show rule then applies first-strong direction. Overrides were not honored in edge.qmd (edge-1.png); fixed by rtl-direction2.lua (item 14, evidence/rtl-override/). hang2.lua and the direction rules ran together, and the hanging-indent rule stayed inside #refs.
- In the Hebrew fixture, the Arabic bibliography entry fell back to Noto Kufi Arabic, because Noto Naskh Arabic was not configured as a fallback.

### PDF-11.AC4 wording issue: "p. 45"

- PDF-11.AC4: RTL: In Hebrew and Arabic paragraphs, citations (Said 1978, 45), a Hebrew author citation, and a mixed group retain correct parenthesis and punctuation order. A mixed bibliography renders each entry in the direction of its first strong character, with its year and page range ordered correctly.

PDF-11.AC4 describes citations as "(Said 1978, 45)". With Chicago author-date 18th edition and lang he or ar, the rendered citation is "(Said 1978, p. 45)". This is a style and locale difference, not a direction defect, but the expected string depends on the CSL and language. The criterion is listed for reconsideration and its wording is unchanged.

## Direction filter

**Current verified implementation:** **Explicit direction overrides in Typst output. Closed (2026-12-30, verified by the lead).** The Pandoc Typst writer drops `dir` attributes on divs, so the first version of the rules ignored overrides (evidence/rtl-citeproc/edge-1.png). Fixed by rtl-direction2.lua: paragraph and heading direction is now decided in Lua at post-quarto, before citeproc, where citations, inline code and math are still visible. An explicit `dir` on an enclosing div or heading wins; otherwise the first strong character decides, ignoring citations. Each block is wrapped in `#[#set text(dir: …)]`, and a div with an explicit `dir` is wrapped outside its own `#block`, because a wrapper placed inside the block changed bidi order but left alignment on the document direction. Only bibliography entries, which citeproc creates later, still use the Typst show rule. Verified: a Hebrew paragraph in `::: {dir="ltr"}` is left-aligned with its period on the right; English in `::: {dir="rtl"}` is right-aligned with its period on the left; a Hebrew paragraph that opens with a Latin citation is now RTL (the first version wrongly made it LTR); the he/ar citation fixtures render unchanged. Evidence: evidence/rtl-override/. PDF-11.AC1 and PDF-11.AC7 are satisfiable.

**rtl-direction2.lua** — provenance: evidence/rtl-override/rtl-direction2.lua. Register it at: post-quarto for Typst. It reads rtl-entries.typ from the same directory, so both files are required.

````lua
-- rtl-direction2.lua (Typst only). Registered at post-quarto (still before citeproc).
-- 1) Paragraph/heading direction is decided HERE, where Cite/Code/Math are still
--    visible: explicit dir on an enclosing div or the block wins; otherwise the first
--    strong character of the block, ignoring citations, inline code and math.
-- 2) Bibliography entries (created later by citeproc) get direction from the Typst
--    show rule in rtl-entries.typ, injected at the top of the document.
local here = pandoc.path.directory(PANDOC_SCRIPT_FILE)
local function strong(s)
  for _, c in utf8.codes(s) do
    if (c >= 0x0590 and c <= 0x08FF) or (c >= 0xFB1D and c <= 0xFDFF) or (c >= 0xFE70 and c <= 0xFEFF) then return 'rtl' end
    if (c >= 0x41 and c <= 0x5A) or (c >= 0x61 and c <= 0x7A) or (c >= 0xC0 and c <= 0x24F) then return 'ltr' end
  end
end
local function inl_dir(inlines)
  local d
  pandoc.Inlines(inlines):walk({
    Cite = function(_) return {} end, Code = function(_) return {} end, Math = function(_) return {} end,
  }):walk({ Str = function(s) if not d then d = strong(s.text) end end })
  return d
end
local function wrap(b, d)
  return { pandoc.RawBlock('typst', '#[#set text(dir: ' .. d .. ')'), b, pandoc.RawBlock('typst', ']') }
end
local function process(blocks, explicit)
  local out = pandoc.Blocks({})
  for _, b in ipairs(blocks) do
    if b.t == 'Div' then
      local d = b.attributes.dir
      if d == 'rtl' or d == 'ltr' then b.attributes.dir = nil else d = explicit end
      b.content = process(b.content, d)
      if d and d ~= explicit then out:extend(wrap(b, d)) else out:insert(b) end
    elseif b.t == 'Para' or b.t == 'Plain' or b.t == 'Header' then
      local d = (b.t == 'Header' and (b.attributes.dir == 'rtl' or b.attributes.dir == 'ltr') and b.attributes.dir) or explicit or inl_dir(b.content)
      if d then out:extend(wrap(b, d)) else out:insert(b) end
    elseif b.t == 'BlockQuote' or b.t == 'BulletList' or b.t == 'OrderedList' then
      if b.t == 'BlockQuote' then b.content = process(b.content, explicit)
      else for i, item in ipairs(b.content) do b.content[i] = process(item, explicit) end end
      out:insert(b)
    else out:insert(b) end
  end
  return out
end
function Pandoc(doc)
  if not quarto.doc.is_format('typst') then return nil end
  local f = io.open(pandoc.path.join({here, 'rtl-entries.typ'}), 'r'); local code = f:read('a'); f:close()
  doc.blocks = process(doc.blocks, nil)
  doc.blocks:insert(1, pandoc.RawBlock('typst', code))
  return doc
end
````

**rtl-entries.typ** — provenance: evidence/rtl-override/rtl-entries.typ.

````typst
// Per-paragraph and per-bibliography-entry direction from the first strong character.
// Paragraphs: show rule on par. Bibliography entries: show rule on the labelled
// blocks <ref-...> that Pandoc citeproc writes for each entry.
#let plain(c) = {
  if c == none { return "" }
  let f = c.func()
  if f == text { return c.text }
  if f == linebreak { return " " }
  if c.has("children") { return c.children.map(plain).join() }
  if c.has("child") { return plain(c.child) }
  if c.has("body") { return plain(c.body) }
  if c.has("text") { return c.text }
  return ""
}
#let strong-dir(s) = {
  for c in s.clusters() {
    if c.match(regex("\\p{L}")) != none {
      if c.match(regex("[\\p{Hebrew}\\p{Arabic}]")) != none { return rtl }
      return ltr
    }
  }
  return none
}
#show block: it => {
  if it.has("label") and it.label != none and str(it.label).starts-with("ref-") {
    let d = strong-dir(plain(it.body))
    if d == none { return it }
    return block(width: 100%, align(if d == rtl { right } else { left }, text(dir: d, it.body)))
  }
  it
}
````

### Registration example

````yaml
---
lang: he
format:
  typst:
    keep-typ: true
    citeproc: true
    filters:
      - path: rtl-direction2.lua
        at: post-quarto
    font-paths: [fonts]
mainfont: "Noto Serif Hebrew"
bibliography: refs.json
csl: chicago-author-date.csl
---
````

### Implementation notes from M2b and M8

**Implementation note (verified 2026-12-30):** The direction filter cannot run after Pandoc citeproc, because citeproc runs after every Lua filter, including post-quarto. Implement it as a Lua filter registered at: post-quarto that injects Typst show rules, the same way hang2.lua injects its rule. Decide paragraph and heading direction in Lua (rtl-direction2.lua), honoring explicit `dir` on divs and headings and skipping citations, code and math when finding the first strong character, and wrap each in `#[#set text(dir: …)]`, with explicit-dir divs wrapped outside their `#block`. Use a `#show block` rule only for citeproc entries, which are blocks labelled `<ref-ID>`. Decide direction from the first strong character. Put each entry in a full-width block aligned right for RTL and left for LTR, not with align(start). The Typst writer drops `dir` attributes, which is why the Lua stage must read them (section 10, item 14). Evidence: evidence/rtl-citeproc/.

**Implementation note (verified 2026-12-30):** The bibliography direction rules and the hanging-indent rule use the same post-quarto injection point. In the test, hang2.lua and rtl-direction.lua ran together, the hanging-indent rule stayed inside #refs, and the English entry was LTR. Only a one-line entry was tested, so check hanging indents on wrapped RTL and LTR entries together in M8. Evidence: evidence/rtl-citeproc/edge.typ.

### Direction rules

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

### Original direction and font architecture text

The following is the original wording of source section 5.4. It says to run the direction filter after Pandoc citeproc and mentions align(start, ...). Those points are listed as wording to revisit and remain unchanged in the source. For Typst, citeproc runs after every Lua filter; the verified implementation is rtl-direction2.lua above.

- **Quarto passthrough (verified by render):** Quarto passes YAML lang to Typst, but dir: rtl does not change the generated Typst. Typst's default dir: auto infers direction from the language, not from each paragraph. So a fully Hebrew document also lays out English paragraphs and English bibliography entries right-to-left, and moves their final periods. The direction filter must therefore set direction per paragraph and per bibliography entry.
- **Direction filter:** add the bundled render-time Lua filter src-tauri/resources/filters/rtl.lua. Run it **after Pandoc citeproc**, so it sees each generated bibliography entry, both in the automatic bibliography and in an existing #refs div. For each paragraph and each bibliography entry, emit isolated Typst text and block settings based on the first strong character, honoring explicit local overrides. Use full-width Typst blocks with align(start, ...) or equivalent, and force code back to LTR.
- Apply the filter and font settings through render-time configuration. Keep existing user filters and metadata. Do not rewrite the user's .qmd to enable RTL.
- **Fonts at render time:** make the bundled fonts available to Typst through TYPST_FONT_PATHS, keeping any existing entries, or through Quarto's font-paths option, without rewriting the user's YAML. Keep the user's chosen main font first and append the Hebrew and Arabic fallbacks. The default list is ("Noto Serif", "Noto Serif Hebrew", "Noto Naskh Arabic"). Noto Naskh Arabic must be an explicit fallback, because Typst has no built-in Arabic font.
- **Portability:** a saved document should also render correctly with standalone Quarto, using the saved bibliography and citation metadata. For automatic mixed paragraphs and bare direction attributes, M2b adds an optional **"Make RTL rendering portable"** action. It copies the filter and fonts, with licenses, into a relative project folder, and adds the filter to Typst metadata only after the user agrees. If the user declines, tell them standalone rendering may differ. Never write absolute app-installation paths into the document.
- **Optional LaTeX (deferred, PDF-08):** if it is built later, require XeLaTeX or LuaLaTeX. pdfLaTeX is not supported for RTL. Missing LaTeX must not affect Typst output.

### Other criterion wording to revisit

(listed only; no criterion or backlog file was changed):

- Section 5.4 says the direction filter must "Run it **after Pandoc citeproc**, so it sees each generated bibliography entry". No Lua filter runs after citeproc for Typst output. The verified mechanism injects Typst show rules before citeproc, and those rules run at typesetting time.
- Section 5.4 says to use "full-width Typst blocks with align(start, ...)". For bibliography entries, align(start) follows the surrounding direction and misplaces the continuation line of an opposite-direction entry in an LTR document. Align to the entry's own direction.
- PDF-11.AC4 describes citations as "(Said 1978, 45)". With Chicago author-date 18th edition and lang he or ar, the rendered citation is "(Said 1978, p. 45)". This is a style and locale difference, not a direction defect, but the expected string depends on the CSL and language.

## Rendering criteria for PDF output that use citeproc

The 21 items tagged resolved:citeproc are listed in the citeproc pipeline above.

## All citation and library items with full criteria

CIT-04 is merged into CIT-02 and is listed after the active items only for traceability.

### CIT-01 — Inline parenthetical citation autocomplete

Open a non-modal library search when the user types [@ and insert the selected source as a parenthetical citation.

- Priority: P0; effort: M; milestone: M2a; CIT-01.AC8 in M2b; CIT-01.AC1 in M4
- Dependencies: CORE-02, CORE-05, LIB-05, LIB-08, CORE-10
- Diff risk: LOW — Inserts one citation at the cursor; must replace only the typed trigger text.

- CIT-01.AC1: Typing [@ followed by smi shows a dropdown containing library entries whose author or title matches 'smi' within 150 ms on a 10,000-entry library; the same parenthetical picker opens when the user presses Shift+Cmd/Ctrl+F8. Selecting the Smith fixture and pressing Enter again completes [@smith2020].
- CIT-01.AC2: The dropdown displays author, year, and title, never the citekey; it appears next to the caret without a modal backdrop, and document focus remains on the current line. Enter or Tab selects the highlighted entry and leaves the citation active on that line for optional details; the user is never asked to choose or edit a citation ID.
- CIT-01.AC3: Search also matches publication year and ignores case and diacritics: francois finds François, and 2020 finds entries published in 2020.
- CIT-01.AC4: Up and Down move through results; Escape closes the dropdown and leaves the literal typed characters; a single undo after selecting and completing a citation restores the text before the trigger.
- CIT-01.AC5: The autocomplete does not open inside inline code, fenced code cells, math, or YAML front matter, and typing a backslash followed by @ inserts a literal character without opening it.
- CIT-01.AC6: Typing ] after selecting a source completes the citation and places the caret after the closing bracket; if no results match, the dropdown shows an inline empty state.
- CIT-01.AC7: RTL: In Hebrew and Arabic paragraphs, typing [@ or pressing the citation shortcut opens the picker with its right edge at the visual caret. Searching כהן, כֹּהֵן, محمد, or محمـد returns the corresponding unpointed or pointed records; results isolate Hebrew, Arabic, and Latin names, keep focus on the document line, and remain inside the viewport near its left edge.
- CIT-01.AC8: RStudio comparison: Pressing Shift+Cmd/Ctrl+F8 opens citation search in 1 chord with 0 modal dialogs and 0 citation-ID prompts; the same chord in RStudio opens 1 modal Insert Citation dialog. The complete insertion of (Said 1978, 45) from this trigger takes at most 9 keystrokes, compared with about 15 in RStudio.
- CIT-01.AC9: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, perform the feature's main citation action. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

### CIT-02 — Narrative citations, name in sentence, and author suppression

Insert narrative citations with @ and switch inline between narrative, parenthetical, and suppressed-author forms.

- Priority: P0; effort: L; milestone: M6
- Dependencies: CIT-01, CIT-08, CIT-03, CORE-10, CORE-01
- Diff risk: LOW — New narrative citations only; existing citations must retain their original form.

- CIT-02.AC1: Typing @smi at the beginning of a paragraph or after whitespace shows the same library dropdown; Tab inserts a narrative citation saved as @smith2020.
- CIT-02.AC2: The editor uses Pandoc citeproc for citation previews and output; in Chicago author-date, @smith2020 renders as Smith (2020), and [@smith2020] renders as (Smith 2020).
- CIT-02.AC3: Typing user@example.com does not open the citation dropdown, and typing [@ opens only the parenthetical flow.
- CIT-02.AC4: After a narrative citation, typing [p. 12] saves @smith2020 [p. 12] and updates the preview with the locator.
- CIT-02.AC5: Typing [-@, selecting Smith, and typing ] saves [-@smith2020]. In [@knuth1984; @smith2020], the inline action Hide author on the second source produces [@knuth1984; -@smith2020]; applying it again restores the original, and with Chicago author-date [-@smith2020] previews as (2020).
- CIT-02.AC6: Selecting [@smith2020, p. 12] and choosing the inline action Name in sentence saves @smith2020 [p. 12]; choosing the reverse action restores [@smith2020, p. 12]. Grouped citations offer only parenthetical editing, and narrative citations do not offer Hide author. After a narrative citation, typing [p. 12] saves @smith2020 [p. 12].
- CIT-02.AC7: RTL: Typing @ after a Hebrew or Arabic word and a space opens the picker; selecting a source inserts an isolated narrative citation. In אמר [@said1978, p. 45] עוד, choosing Name in sentence changes only the citation, and Hide author on the original citation preserves the surrounding sentence and displays suppress-author text in the correct order.
- CIT-02.AC8: RStudio comparison: With [@said1978, p. 45] selected, pressing Enter opens its inline editor and selecting Name in sentence converts it to @said1978 [p. 45] in at most 3 actions, with 0 modal dialogs. RStudio: about 13 keystrokes to edit the citation source manually (reconstructed from docs/source, not measured).
- CIT-02.AC9: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, perform the feature's main citation action. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

### CIT-03 — In-flow locators, prefixes, and suffixes

Allow page numbers and other citation details to be typed without leaving the citation.

- Priority: P0; effort: L; milestone: M2b
- Dependencies: CIT-01, CORE-10, CORE-01
- Diff risk: LOW — Edits are confined to the active citation and preserve existing citation text outside the edited detail.

- CIT-03.AC1: Immediately after selecting a source, the user continues typing in the same inline input on the document line; with Smith selected, typing , p. 12] saves [@smith2020, p. 12].
- CIT-03.AC2: After selecting the Said 1978 fixture, typing the bare number 45 and pressing Enter saves [@said1978, p. 45]. Typing p.45, pp. 33-35, chap. 2, chapter 4, l. 10, or sec. 4 saves the entered locator text without losing its label.
- CIT-03.AC3: Typing [see @, selecting Smith, and then typing , p. 12, emphasis added] saves [see @smith2020, p. 12, emphasis added]; pressing Alt+Enter while composing toggles an inline prefix input on the same document line, and entering see there produces the same prefix without moving focus out of the document.
- CIT-03.AC4: Inserting (Said 1978, 45) with Shift+Cmd/Ctrl+F8, said, Enter, 45, Enter takes exactly 9 keystrokes; the formatted citation updates while the locator is entered, and document focus never leaves the current line.
- CIT-03.AC5: Completing a citation returns directly to writing; Escape during detail entry closes suggestions while retaining the entered text.
- CIT-03.AC6: RTL: In a Hebrew paragraph, entering ע׳ 45, and in an Arabic paragraph entering ص ٤٥, saves each locator exactly as entered and previews it after the source in RTL reading order. Typing the Hebrew prefix ראו or Arabic prefix انظر preserves logical input order; Left/Right and Shift selection within the active locator follow CORE-10.
- CIT-03.AC7: RStudio comparison: Inserting (Said 1978, 45) takes 9 keystrokes or fewer, compared with about 15 in RStudio through either inline completion or its dialog, and matches or improves on Word with Zotero's about 9 keystrokes. The test requires 0 modal dialogs, focus remaining on the document line, the locator typed in flow, and (Said 1978, 45) displayed while editing.
- CIT-03.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, perform the feature's main citation action. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- CIT-03.AC9: With citeproc: true, a citation containing the prefix see, locator p. 45, and suffix emphasis added renders in both the editor and Typst PDF using Pandoc citeproc, and the saved citation remains standard Pandoc Markdown.

### CIT-05 — Multi-citation grouping and ordering

Build and rearrange groups of citations inside one pair of brackets.

- Priority: P0; effort: M; milestone: M6
- Dependencies: CIT-03, CORE-10, CORE-01
- Diff risk: MED — Regrouping could normalize separators or brackets across existing citations if implemented broadly.

- CIT-05.AC1: After selecting Smith in [@, typing ; opens the source search again; selecting Jones and typing ] saves [@smith2020; @jones2021].
- CIT-05.AC2: Each source in a group accepts its own prefix, locator, and suppress-author state; the fixture [see @knuth1984, pp. 33-35; also -@wickham2015, chap. 1] round-trips unchanged.
- CIT-05.AC3: Inline actions move a selected source left or right within its group, and adding Jones to an existing [@smith2020] appends ; @jones2021 before the closing bracket.
- CIT-05.AC4: Removing one source from a three-source group leaves the other two in their original order; removing the last source removes the citation.
- CIT-05.AC5: The preview of the whole group updates after every addition, removal, or reorder, following the sorting rules of the chosen CSL style.
- CIT-05.AC6: Combining two adjacent existing citations, [@smith2020] and [@jones2021], saves [@smith2020; @jones2021] and changes no other text in the document.
- CIT-05.AC7: RTL: In [@smith2020; @said1978] inside an Arabic paragraph, the group is one isolated citation. Inline controls are labeled Move earlier and Move later and change logical source order independently of visual direction; moving the second source earlier saves [@said1978; @smith2020], and Shift-selecting across the group selects the entire citation.
- CIT-05.AC8: RStudio comparison: Inserting [@said1978; @smith2020] takes at most 14 keystrokes, with 0 modal dialogs: press Shift+Cmd/Ctrl+F8, type said, Enter, type ;, type smith, Enter, and Enter to finish. RStudio: 17 keystrokes (reconstructed from docs/source, not measured).
- CIT-05.AC9: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, perform the feature's main citation action. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- CIT-05.AC10: A grouped citation [@smith2020; -@said1978, p. 45] is processed by Pandoc citeproc in the editor and in the Typst PDF, producing the same citation text in both.

### CIT-06 — Live CSL citation preview

Render citations in the visual editor using the document's chosen citation style.

- Priority: P0; effort: L; milestone: M6 (partial work: M2b)
- Dependencies: CORE-02, LIB-07, LIB-08, CORE-10
- Diff risk: LOW — Rendered citation text is a display layer and must never replace the stored citation markup.

- CIT-06.AC1: With Chicago author-date and a fixture by Jane Smith published in 2020, [@smith2020, p. 12] displays (Smith 2020, 12); switching to IEEE displays a numeric citation such as [1].
- CIT-06.AC2: Inserting a citation or editing a locator updates the displayed citation within 300 ms on a document with 200 citations, and the last keystroke wins if an older computation finishes later.
- CIT-06.AC3: In a numeric or footnote style, inserting a new source before existing citations recalculates all affected citations so numbering and repeated-citation forms match the whole document context.
- CIT-06.AC4: Saving after any preview refresh leaves the .qmd file byte-identical; the citation markup remains [@smith2020, p. 12].
- CIT-06.AC5: Editing a library record's publication year updates every displayed citation of that record without changing the .qmd file.
- CIT-06.AC6: For a fixture corpus, displayed citations match Pandoc citeproc output in text content for the same CSL file and locale, ignoring whitespace-only differences.
- CIT-06.AC7: RTL: A Hebrew sentence containing [@smith2020, p. 12]. displays the citation as (Smith 2020, 12) with the final sentence punctuation at the visual left end of the sentence. Hebrew and Arabic author names render with their locators after the name or year in RTL order, including repeated citations, and previewing changes no source bytes.
- CIT-06.AC8: RStudio comparison: Immediately after inserting a citation and after each locator change, the formatted citation appears in the document within 300 ms with 0 hover actions; RStudio displays citation source and requires hovering to see the formatted preview.
- CIT-06.AC9: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, perform the feature's main citation action. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- CIT-06.AC10: RTL: In a Hebrew or Arabic document, the live preview isolates English citation-related text and punctuation so that an English sentence followed by a citation keeps its punctuation in the same position as the Typst PDF.

### CIT-07 — Citation style selection

Choose a bundled or custom CSL style and apply it consistently to the editor and PDF.

- Priority: P0; effort: M; milestone: M9
- Dependencies: CORE-06, CIT-06, CORE-10, CORE-01
- Diff risk: MED — Changing styles writes YAML; adding default styles automatically would create unnecessary diffs.

- CIT-07.AC1: The bundled offline styles are Chicago author-date, Chicago notes and bibliography, APA 7, MLA 9, and IEEE, and the user can select an additional local .csl file.
- CIT-07.AC2: Selecting APA 7 for a document without csl appends only a csl path if the document already uses Pandoc citeproc; if it does not, the editor offers the explicit conversion in PDF-07 and changes the citation method only after confirmation. Existing YAML keys keep their order.
- CIT-07.AC3: Selecting a bundled style copies its CSL file into a document- or project-relative folder and writes that relative path, so quarto render from a terminal can use the same style without the app.
- CIT-07.AC4: Opening an existing document with no csl field previews the effective inherited style and does not add csl or citeproc to the file.
- CIT-07.AC5: Loading an invalid XML or non-CSL file shows an error and leaves the previous style and document unchanged.
- CIT-07.AC6: If the document specifies lang, the preview uses that locale when the citation processor supports it.
- CIT-07.AC7: RTL: Selecting a CSL style and setting lang: he previews with he-IL locale terms when supported; lang: ar uses ar locale data when available. The style dropdown anchors to its control and displays Hebrew and Arabic style names correctly; if a locale is unavailable, the editor shows a warning and falls back to English without reversing RTL paragraphs.
- CIT-07.AC8: RStudio comparison: Switching the document to APA 7 takes at most 5 actions, with 0 modal dialogs and 0 manual YAML edits: open the inline citation-style picker, type apa, and select APA 7. RStudio: about 13 typed keystrokes to add csl: apa.csl in YAML, plus navigation to the front matter (reconstructed from docs/source, not measured).
- CIT-07.AC9: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, perform the feature's main citation action. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

### CIT-08 — Unified reference and cross-reference picker

Show bibliographic references and document cross-reference labels together in one @ picker while preserving their distinct types.

- Priority: P0; effort: M; milestone: M6
- Dependencies: CIT-01, CORE-10, CORE-01
- Diff risk: LOW — Cross-reference completion inserts one reference; misclassification would otherwise alter existing references.

- CIT-08.AC1: Typing @ at the start of a word opens one dropdown with labeled groups for library references and document cross-references to figures, tables, equations, and sections; typing map filters both groups by title, caption, author, or label.
- CIT-08.AC2: Typing @fig- shows figure labels defined in the document, including #| label: fig-map, {#fig-flow}, and a numbered image with {#fig-photo}; selecting fig-map inserts @fig-map.
- CIT-08.AC3: Reserved Quarto cross-reference prefixes, including sec, fig, tbl, eq, and lst, and custom prefixes declared in project metadata are classified as cross-references and do not require entries in the generated bibliography.
- CIT-08.AC4: A library entry and a figure can coexist in one document; [@smith2020] and @sec-methods each retain their own visual behavior. Selecting a cross-reference inside [@ inserts only that cross-reference and does not add it to the library or generated bibliography.
- CIT-08.AC5: A library entry and a figure can coexist in one document; [@smith2020] and @sec-methods each retain their own visual behavior.
- CIT-08.AC6: Deleted or renamed targets show an inline missing-reference marker, and neither opening nor previewing rewrites the reference.
- CIT-08.AC7: RTL: In an Arabic paragraph, typing @ opens the unified picker anchored at the caret's right side. Hebrew and Arabic figure captions such as خريطة المنطقة and מפת האזור match searches; selecting a Hebrew figure inserts its unchanged @fig- identifier as an isolated LTR source token.
- CIT-08.AC8: RStudio comparison: Typing @ and map lists both matching references and matching figure, table, equation, or section cross-references in one picker. In a fixture whose only match for ma is fig-map, inserting @fig-map by typing @ma and pressing Enter takes at most 4 keystrokes, with 0 modal dialogs. RStudio: about 5 keystrokes, @ map Enter (reconstructed from docs/source, not measured).
- CIT-08.AC9: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, perform the feature's main citation action. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

### CIT-09 — Inline editing of existing citations

Edit or remove an existing citation through a small non-modal editor attached to it.

- Priority: P0; effort: M; milestone: M6
- Dependencies: CIT-03, CIT-05, CIT-06, CORE-10, CORE-01
- Diff risk: LOW — Only the citation explicitly edited is rewritten.

- CIT-09.AC1: Clicking a rendered citation opens an inline editor showing the source title, author, year, locator, prefix, suffix, and author-suppression state, without showing its citekey.
- CIT-09.AC2: Changing the locator from p. 12 to p. 14 in [@smith2020,p. 12] changes only the locator and preserves the original missing space after the comma.
- CIT-09.AC3: Replacing the source in one item of a group retains that item's locator and all other items.
- CIT-09.AC4: Enter or clicking back into the document commits valid changes; Escape cancels uncommitted changes; the document itself remains navigable without a modal window.
- CIT-09.AC5: Opening and closing the inline editor without changes leaves the file byte-identical.
- CIT-09.AC6: Deleting a citation with Backspace or the Remove action removes only that citation, and one undo restores it.
- CIT-09.AC7: RTL: Clicking a citation in a Hebrew or Arabic paragraph opens the inline editor next to that citation without shifting focus into a modal. Hebrew and Arabic locator fields detect direction automatically, and Left, Right, Shift+Left, and Shift+Right behave as in CORE-10; changing only the locator preserves the rest of the paragraph.
- CIT-09.AC8: RStudio comparison: Changing [@said1978, p. 45] to page 46 and seeing the formatted result takes at most 3 actions, with 0 modal dialogs: clicking the citation opens its inline editor with the locator value 45 selected, and typing 4 and 6 replaces it while immediately showing (Said 1978, 46). RStudio: 4 actions to see the formatted result, consisting of 1 caret-placement action, 2 keystrokes, and 1 hover for the formatted preview (reconstructed from docs/source, not measured).
- CIT-09.AC9: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, perform the feature's main citation action. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- CIT-09.AC10: Editing an existing citation's locator updates its inline preview through Pandoc citeproc; after saving, a standalone quarto render produces the same updated citation.

### CIT-10 — Unresolved citation indicators

Mark citations that cannot be resolved to a library record or project bibliography.

- Priority: P0; effort: S; milestone: M6 (partial work: M2b)
- Dependencies: CIT-06, CORE-10, CORE-01
- Diff risk: LOW — Indicators are visual only and preserve unknown citation text.

- CIT-10.AC1: A document containing [@unknown2001] with no matching entry displays a distinct missing-citation marker with an inline action to choose a replacement source.
- CIT-10.AC2: The marker does not display the raw citekey as its primary label; the raw source remains viewable in source mode.
- CIT-10.AC3: Importing a matching record or restoring a deleted record clears the marker without reopening the document.
- CIT-10.AC4: Rendered preview continues to display other valid citations in the same group.
- CIT-10.AC5: Saving an otherwise unmodified document retains every unresolved citation exactly as written.
- CIT-10.AC6: RTL: An unresolved citation at the beginning, middle, or end of a Hebrew or Arabic sentence displays an isolated marker that does not move adjacent punctuation. Its replacement picker is anchored to the marker and follows the sentence direction; replacing it changes only that citation.
- CIT-10.AC7: RStudio comparison: Opening a document containing one unresolved citation displays one editor warning after 0 user actions, with 0 modal dialogs and without rendering. RStudio: 1 render or preview action is required to discover the missing citation, because its editor shows no warning (reconstructed from docs/source, not measured).
- CIT-10.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, perform the feature's main citation action. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- CIT-10.AC9: Opening a document containing [@nosuchkey] immediately shows an editor warning identifying the missing citation. Rendering that document alongside valid citations through Pandoc citeproc completes successfully, produces a PDF with a visible unresolved-citation marker such as (nosuchkey?), and shows the warning in the diagnostics panel; it does not stop the render outright.

### CIT-11 — Reference list placement and preview

Insert and preview the document's reference list at a chosen location.

- Priority: P0; effort: M; milestone: M8
- Dependencies: CIT-06, FMT-04, CORE-10, CORE-01
- Diff risk: MED — Inserting a block changes surrounding blank lines and must not rewrite existing reference sections.

- CIT-11.AC1: The slash command "Reference list" inserts ### References followed by ::: {#refs} and ::: at the current block boundary.
- CIT-11.AC2: If the document already contains a {#refs} div, the command moves the cursor to it instead of inserting a duplicate.
- CIT-11.AC3: The visual editor previews the formatted reference list in the chosen CSL style and refreshes it when cited sources or library metadata change.
- CIT-11.AC4: A document without a reference-list block retains Quarto's default behavior of placing references at the end, and no block is inserted automatically.
- CIT-11.AC5: Preview content is not written back into the .qmd file.
- CIT-11.AC6: RTL: The reference-list preview displays Hebrew and Arabic entries RTL and English entries LTR, each isolated from neighboring entries. Inserting a reference list into an Arabic document uses the localized heading when available and writes only the new block; a manually set direction wrapper controls the whole list.
- CIT-11.AC7: RStudio comparison: On an empty line, typing /refs and pressing Enter inserts the References heading and {#refs} div and previews the formatted list, in at most 6 keystrokes, with 0 modal dialogs. RStudio: about 30 keystrokes to type the heading and div manually, with no formatted preview (reconstructed from docs/source, not measured).
- CIT-11.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, perform the feature's main citation action. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- CIT-11.AC9: The reference-list preview and the Typst PDF reference list are both generated by Pandoc citeproc from the project's CSL-JSON bibliography.
- CIT-11.AC10: RTL regression: In a Hebrew document, the reference-list preview displays the English entry Said, Edward W. ... as LTR, with its trailing period immediately after the final text on the right, while Hebrew and Arabic entries display RTL.

### CIT-12 — Recent citations and ibid

Rank recently cited references first and let the user repeat the last cited work inline.

- Priority: P1; effort: M; milestone: M6
- Dependencies: CIT-01, CORE-10, CORE-01
- Diff risk: LOW — Recency data is stored outside the .qmd file; selecting a recent work writes only a normal citation.

- CIT-12.AC1: With no search query, opening [@ lists references cited in the current session before other references, ordered from most recently cited to least recently cited, without duplicate entries.
- CIT-12.AC2: Typing said in a library containing Said 1978, Smith 2020, and Jones 2021 ranks matching recently cited entries first while still showing other matching sources.
- CIT-12.AC3: Typing [@ibid after citing Said 1978 offers Said 1978 as the first result; selecting it inserts the normal citation [@said1978], and the chosen citation style determines whether the rendered text uses ibid.
- CIT-12.AC4: Typing [@ibid in a document with no previous citation shows an inline empty state and does not insert a citation named ibid.
- CIT-12.AC5: Merged or deleted references are omitted from recent suggestions or resolved to the surviving record; recency tracking writes nothing to the .qmd file.
- CIT-12.AC6: RTL: Recent and ibid suggestions in Hebrew and Arabic paragraphs show isolated bilingual author and title text and use the same caret anchoring as CIT-01. Selecting the Arabic or Hebrew most recent work inserts its unchanged citation and leaves surrounding RTL text intact.
- CIT-12.AC7: RStudio comparison: After citing Said 1978, pressing Shift+Cmd/Ctrl+F8, Enter to select the most recently cited source, and Enter to finish inserts [@said1978] again in at most 3 keystrokes, with 0 modal dialogs. RStudio: 7 keystrokes to reinsert the citation (reconstructed from docs/source, not measured).
- CIT-12.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, perform the feature's main citation action. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- CIT-12.AC9: Selecting ibid inserts a normal Pandoc citation to the previous source; Pandoc citeproc and the chosen CSL style determine whether the rendered citation displays ibid.

### LIB-01 — Global canonical CSL-JSON library storage

Persist every reference in one global library shared by all projects, using validated CSL-JSON as the single source of bibliographic data. LIB-16 enforces bibliographic completeness checks on every write path.

- Priority: P0; effort: L; milestone: M4 (partial work: M2a)
- Dependencies: None
- Diff risk: LOW — Library storage is separate from document content.

- LIB-01.AC4: Canonical bibliographic metadata lives only in CSL-JSON. A separate identity sidecar stores internal record IDs, generated citekeys, retired keys, and aliases; the search index is fully rebuildable from the global CSL-JSON library.
- LIB-01.AC5: Deleting the search index and restarting rebuilds it from the global CSL-JSON library without losing records or changing identities.
- LIB-01.AC6: Hebrew, Arabic, and accented Latin text survive a storage round trip without changes.
- LIB-01.AC7: RTL: Storing and reloading CSL-JSON records containing כֹּהֵן, דָּנָה and محمد، علي preserves the exact Unicode code points, including niqqud, harakat, and existing directional characters. Derived indexes may normalize search terms but never rewrite the stored CSL-JSON.
- LIB-01.AC8: RIS and BibTeX are import formats, and BibLaTeX is also an optional export format. Any pre-existing RIS library is converted to CSL-JSON in a single atomic migration that preserves citekeys, unknown fields, and a backup of the original file; a failed migration leaves the original library usable.
- LIB-01.AC9: RTL: After importing Hebrew records containing כֹּהֵן and Arabic records containing محمد، علي into the global CSL-JSON library, saving and reloading preserves the exact Unicode code points.
- LIB-01.AC10: The app uses one global library in its application data directory; opening two different projects shows the same references, and a reference added or edited in one project is available in the other.
- LIB-01.AC11: The global store is a UTF-8 CSL-JSON array; each record has a unique id, a CSL type, and bibliographic fields. Repeated authors and keywords retain their order, and custom fields and multiline abstracts survive saving and reloading.
- LIB-01.AC12: A write containing invalid JSON, a record without id or type, or duplicate record IDs is rejected, and the previous stored library remains intact. There is no storage API that persists canonical library metadata as RIS or BibTeX.
- LIB-01.AC13: Structurally valid CSL-JSON records are also checked for bibliographic completeness by LIB-16. Missing recommended content fields do not reject the write; LIB-16 saves and flags those records.

### LIB-02 — Import RIS files

Import one or more RIS files and report invalid or unsupported records without discarding valid data.

- Priority: P0; effort: M; milestone: M4
- Dependencies: LIB-01, LIB-05
- Diff risk: LOW — Importing references does not modify open document text.

- LIB-02.AC1: Importing a UTF-8 RIS file with three valid records of types JOUR, BOOK, and CHAP creates three global CSL-JSON records of types article-journal, book, and chapter with the same authors, titles, years, and repeated fields.
- LIB-02.AC2: CRLF, LF, and a leading UTF-8 BOM are accepted; continuation lines in AB remain part of the abstract.
- LIB-02.AC3: A file whose second record is malformed imports the first and third records and reports the second record and its starting line; the report includes counts of imported and rejected records.
- LIB-02.AC4: Unknown or unrecognized RIS publication types import as CSL type document, retain the original type in custom metadata, and are flagged in the import report rather than being silently discarded.
- LIB-02.AC5: Canceling an import before commit leaves the library unchanged, and undoing a completed import removes only the records added by that import.
- LIB-02.AC6: RTL: Importing a UTF-8 RIS file with Hebrew and Arabic AU, TI, JO, and AB fields creates records identical to the input fields. An import report containing a Hebrew title and an Arabic author displays each value in its own isolated direction.
- LIB-02.AC7: Unknown RIS tags are retained in the imported record's custom metadata so that no imported field is silently lost; the original RIS file is not modified.

### LIB-03 — Import and convert BibTeX

Convert BibTeX and BibLaTeX entries into records in the global canonical CSL-JSON library.

- Priority: P0; effort: L; milestone: M8
- Dependencies: LIB-01, LIB-05
- Diff risk: LOW — Import converts library data only; existing document citations are handled by a separate migration item.

- LIB-03.AC1: Importing @article{abc, author={Jane Smith and John Doe}, title={Field Methods}, year={2020}, journal={Methods}, doi={10.1000/xyz}} stores a CSL-JSON article-journal record with two ordered authors and the corresponding title, issued date, container-title, and DOI fields.
- LIB-03.AC2: Books, book chapters, theses, reports, conference papers, and web pages map to the corresponding CSL types; corporate authors written as {World Bank} remain a single literal corporate author.
- LIB-03.AC3: LaTeX accents such as Fran\c{c}ois, defined @string macros, and entries using crossref are resolved or reported explicitly.
- LIB-03.AC4: Fields with no direct CSL-JSON equivalent are preserved in custom metadata or listed in a per-entry conversion report; no field is dropped silently.
- LIB-03.AC5: After import, bibliographic reads come from the global CSL-JSON library rather than the original BibTeX file; a malformed entry is reported with its line while other valid entries import.
- LIB-03.AC6: RTL: Converting a BibTeX entry with author={כהן, דנה and {جامعة القاهرة}} and title={מחקר על Middle East} stores two authors in their original order and preserves the title's logical text as CSL-JSON. The conversion report shows rejected Hebrew or Arabic entries with correctly isolated text.
- LIB-03.AC7: RTL: Converting a BibTeX entry with Hebrew and Arabic authors into the global CSL-JSON library preserves both authors in their original order and preserves the title's logical Unicode text.

### LIB-04 — Import CSL-JSON

Validate and import CSL-JSON reference arrays into the global canonical CSL-JSON library.

- Priority: P0; effort: M; milestone: M4
- Dependencies: LIB-01, LIB-05
- Diff risk: LOW — Import affects library storage and does not rewrite documents.

- LIB-04.AC1: Importing a CSL-JSON article-journal object with two authors, issued date-parts [[2020, 5]], and a DOI stores one article-journal record with both authors in order, the date, and the DOI.
- LIB-04.AC2: A literal corporate author remains a CSL literal corporate author after storage and reloading.
- LIB-04.AC3: Date ranges, approximate dates, and rich-text markup such as <i>Title</i> are preserved in the stored CSL-JSON record.
- LIB-04.AC4: Imported data passes through the same CSL-JSON validation used by every other library write, and the library assigns or resolves the stored id according to LIB-05.
- LIB-04.AC5: Invalid JSON rejects the file with a parse location and creates no partial records; one invalid object in an otherwise valid array is reported separately while valid objects import.
- LIB-04.AC6: RTL: Converting CSL-JSON with a Hebrew personal author, an Arabic literal corporate author, title, and language he or ar preserves those values in CSL-JSON. Regenerating CSL-JSON returns the same personal author fields, corporate author, and language.
- LIB-04.AC7: RTL: Importing CSL-JSON with Hebrew and Arabic authors, a corporate author, and language he or ar stores and reloads those exact values in the global CSL-JSON library.

### LIB-05 — Stable generated citekeys

Assign each library record a permanent unique citation key hidden from the normal interface.

- Priority: P0; effort: M; milestone: M4 (partial work: M2a)
- Dependencies: LIB-01
- Diff risk: MED — Changing an existing key would require rewriting every document citation that uses it.

- LIB-05.AC1: Importing Jane Smith's 2020 article generates smith2020; a second distinct Smith 2020 work generates a different valid key such as smith2020b.
- LIB-05.AC2: Editing the first record's author, year, or title, restarting the app, and regenerating exported bibliographies all retain smith2020; a persisted alias for that record also continues to resolve after restarting.
- LIB-05.AC3: A record without an author or year still receives a valid unique key; Hebrew and Arabic names produce a deterministic valid key, and deleted keys are not reused for different records.
- LIB-05.AC4: Every generated key begins with a letter or underscore, contains only letters, digits, and underscores, is valid Pandoc citation syntax, and does not begin with a reserved cross-reference prefix.
- LIB-05.AC5: Library screens, search results, autocomplete, citation editing, and duplicate review show bibliographic details rather than citekeys; the visual interface never requires the user to type a citekey.
- LIB-05.AC6: An architecture check fails if application code other than the library module assigns citekeys or writes canonical library data.
- LIB-05.AC7: RTL: Citekey generation removes niqqud, Arabic diacritics, and tatweel only for key creation, lowercases Latin text, and applies a versioned deterministic mapping: Hebrew א a, ב b, ג g, ד d, ה h, ו v, ז z, ח h, ט t, י y, כ/ך k, ל l, מ/ם m, נ/ן n, ס s, ע omitted, פ/ף p, צ/ץ ts, ק q, ר r, ש sh, ת t; Arabic ا a, ب b, ت t, ث th, ج j, ح h, خ kh, د d, ذ dh, ر r, ز z, س s, ش sh, ص s, ض d, ط t, ظ z, ع omitted, غ gh, ف f, ق q, ك k, ل l, م m, ن n, ه h, و w, ي y, with hamza forms normalized to their base letter and ة to h. Thus כהן in 2020 gives khn2020 and محمد in 2021 gives mhmd2021. If the author is missing or transliteration yields no ASCII characters, use the same transliteration on the first title word, then fall back to ref2020, or ref if there is no year; collisions receive b, c, and so on, and existing keys never change.

### LIB-06 — Optional BibLaTeX export

Export the global canonical CSL-JSON library to BibLaTeX only when the user explicitly requests an interoperability export.

- Priority: P2; effort: M; milestone: Deferred
- Dependencies: LIB-01, LIB-05
- Diff risk: LOW — Writes a separate bibliography file and skips writes when content is unchanged.

- LIB-06.AC1: Exporting an article-journal CSL-JSON record by Smith in 2020 with key smith2020 produces an @article{smith2020, ...} entry with matching author, title, year, and journal.
- LIB-06.AC2: Characters &, %, $, #, _, and braces in metadata are escaped so that the generated file imports back through Pandoc with the original text.
- LIB-06.AC3: The same records generate BibLaTeX and CSL-JSON entries with matching keys, authors, titles, years, and DOI; repeated BibLaTeX exports are byte-identical.
- LIB-06.AC4: quarto pandoc reads the exported file as biblatex, and a Typst render with citeproc: true using the exported file resolves its citations through Pandoc citeproc.
- LIB-06.AC5: If the destination contains a bibliography file not previously generated by the editor, generation refuses to overwrite it and reports the conflict.
- LIB-06.AC6: Conversion losses are reported per record and do not alter the global CSL-JSON library. Saving, importing, inserting citations, and rendering a new document create no .bib file; only an explicit BibLaTeX export does, and that export does not change the document's bibliography field.
- LIB-06.AC7: RTL: Explicit BibLaTeX export writes Hebrew and Arabic authors and titles as UTF-8 with logical character order, preserves Hebrew and Arabic diacritics, and imports back through Pandoc with the same text.

### LIB-07 — Generate cited-subset CSL-JSON bibliography

Generate one deterministic CSL-JSON bibliography per project containing only the references cited by that project's documents, drawing them from the global library.

- Priority: P0; effort: L; milestone: M4 (partial work: M2a)
- Dependencies: LIB-01, LIB-05
- Diff risk: LOW — The project bibliography is separate from the .qmd file; deterministic ordering and formatting limit its Git diffs to actual changes, and unchanged citations produce no diff.

- LIB-07.AC1: Generating from the global CSL-JSON library writes one project-relative .json file; each object contains id equal to the cited record's stable citekey, a CSL type, and mapped bibliographic fields. The same generated data feeds the live preview and Quarto.
- LIB-07.AC3: Generating twice produces byte-identical output; changing one cited record changes only that record's generated data, and unchanged content does not rewrite the file.
- LIB-07.AC4: If the destination contains a bibliography file not generated by the editor, generation refuses to overwrite it and reports the conflict; any conversion warnings are reported per record without altering the global library.
- LIB-07.AC5: A corpus document with format.typst.citeproc: true resolves every citation through the generated .json file using Pandoc citeproc; generation never creates a .bib file.
- LIB-07.AC6: Editing or deleting a project's derived CSL-JSON file does not change the global library; regenerating recreates identical output.
- LIB-07.AC7: RTL: Generated CSL-JSON preserves Hebrew and Arabic author, title, and container-title fields and maps RIS LA values he and ar to language. JSON output is UTF-8-compatible and preserves logical character order; private notes remain excluded.
- LIB-07.AC8: Given a global library containing A, B, C, and D, a project whose documents cite A and B produces a bibliography containing exactly A and B: no uncited entry is present, and no cited key available in the global library is missing. Include citations in footnotes, included files, and nocite metadata; exclude cross-references and text inside code. A cited key missing from the global library is reported as a warning under CIT-10.
- LIB-07.AC9: Saving a project after adding a citation to C adds C to its bibliography; saving after removing the last citation to A removes A. In a multi-document project, a reference remains while any saved document in that project still cites it; removing the final citation writes an empty JSON array [].
- LIB-07.AC10: A Quarto project uses one shared bibliography at its root, named after the project directory, such as project.references.json; a standalone paper.qmd is treated as its own project and uses paper.references.json. The bibliography is written atomically whenever the document is saved and refreshed before rendering.
- LIB-07.AC11: With the app closed, running plain quarto render paper.qmd in the saved project directory produces a PDF whose citations and bibliography come from the project's CSL-JSON file, without access to the global library.
- LIB-07.AC12: Output is UTF-8 without a BOM, uses LF line endings and two-space indentation, and ends with one newline. Entries are sorted by id using ascending Unicode code-point order; object keys are sorted lexicographically at every nesting level, while arrays within a record retain their existing order. No timestamps are written. Saving or rendering again with unchanged citations and metadata produces no Git diff and does not change the file's modification time.
- LIB-07.AC13: CSL-JSON output copies the cited records' public bibliographic fields from the global library; unknown fields other than private notes are preserved, and journal articles, books, chapters, theses, reports, conference papers, web pages, and interviews retain their CSL types.

### LIB-08 — Attach the project bibliography on first citation

Connect a document to its generated CSL-JSON bibliography when the user inserts the first citation.

- Priority: P0; effort: M; milestone: M4 (partial work: M2a)
- Dependencies: CORE-06, LIB-07, CORE-10, CORE-01
- Diff risk: MED — Adds YAML metadata to the document; must preserve existing bibliography and project settings.

- LIB-08.AC1: Inserting the first citation into a new standalone document named paper.qmd prepares the generated CSL-JSON bibliography; saving writes paper.references.json containing the cited references and adds only bibliography: paper.references.json for the bibliography metadata. A document in a multi-document Quarto project references that project's single shared CSL-JSON bibliography. No .bib file is created.
- LIB-08.AC2: Inserting a second citation from the same library makes no further front-matter changes.
- LIB-08.AC3: If the document inherits a compatible generated bibliography from _quarto.yml, no document-level bibliography field is added.
- LIB-08.AC4: If the document already declares an external bibliography, the editor preserves it and offers to import it or append the generated bibliography to the existing list; it never silently replaces the existing path.
- LIB-08.AC5: For a new standalone document targeting Typst, the first save or citation ensures format.typst.citeproc: true unless an equivalent effective citeproc setting already exists. Opening an existing document leaves its metadata unchanged; if that document does not use citeproc, the editor offers the explicit conversion in PDF-07.
- LIB-08.AC6: Undoing the first citation restores the document's original front matter exactly.
- LIB-08.AC7: RTL: Inserting the first citation into פרק.qmd or فصل.qmd creates a relative CSL-JSON bibliography with the same Unicode basename and adds only the bibliography metadata. Existing lang: he, lang: ar, and dir fields remain byte-identical.
- LIB-08.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, insert the first citation into a copy of the fixture without bibliography metadata. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- LIB-08.AC9: Saving a second document in the same Quarto project links it to the same project CSL-JSON bibliography, using a path relative to that document; both documents' citations are included in that file.

### LIB-09 — Duplicate detection during import

Detect likely duplicate references before adding imported records.

- Priority: P0; effort: M; milestone: M4
- Dependencies: LIB-01, LIB-05
- Diff risk: LOW — Detection reads library data and does not change documents.

- LIB-09.AC1: Two records with DOIs https://doi.org/10.1000/ABC and 10.1000/abc are flagged as duplicates, as are equivalent ISBN-10 and ISBN-13 values for the same edition.
- LIB-09.AC2: Records without identifiers are flagged when normalized first author, title, and year match after ignoring case, punctuation, and diacritics.
- LIB-09.AC3: Two records with different DOIs are not merged automatically merely because their titles are similar; interview records for different anonymized participants remain distinct.
- LIB-09.AC4: Import checks both the existing library and duplicates within the incoming file, and offers keep both, skip, or review for each flagged pair.
- LIB-09.AC5: No duplicate is merged or deleted automatically; keeping both assigns distinct keys.
- LIB-09.AC6: Checking an import of 500 records against 10,000 existing records completes within 3 seconds.
- LIB-09.AC7: RTL: Duplicate detection treats כֹּהֵן and כהן as equivalent, and محمد، العـربية and محمد العربية as equivalent after removing diacritics and tatweel and normalizing punctuation, when year and author also match. The stored records retain their original diacritics, and duplicate review displays each field in its own direction.

### LIB-10 — Merge duplicate references without breaking citations

Merge selected duplicate records, update derived CSL-JSON, and keep all existing citations resolving.

- Priority: P1; effort: L; milestone: M8
- Dependencies: LIB-01, LIB-05, LIB-09, LIB-07
- Diff risk: MED — Existing .qmd citations remain unchanged, but projects citing multiple aliases for one source may gain a minimal metadata entry for a portable alias filter.

- LIB-10.AC1: Reviewing two duplicates shows a field-by-field comparison and lets the user choose values; the merged result is saved as a valid CSL-JSON record in the global library.
- LIB-10.AC2: After merging B into A, documents citing either original key still resolve to the merged record through a persistent alias; existing .qmd files remain byte-identical.
- LIB-10.AC3: New citations of the merged record use only the surviving key, and the merged duplicate no longer appears as a separate item in autocomplete.
- LIB-10.AC5: Undo restores both original records and removes the alias, provided neither record has been edited since the merge; otherwise the app warns before undoing.
- LIB-10.AC6: RTL: The merge comparison displays Hebrew and Arabic fields RTL and isolates mixed Latin text. Choosing an Arabic title from one record and a Hebrew author from another stores those exact values; aliases referenced from RTL documents continue to resolve.
- LIB-10.AC7: If one project cites both a surviving key and its alias, saving also installs a project-local Pandoc alias filter that runs before citeproc, and references it through a relative path; standalone rendering then produces one bibliography entry for the merged source. Other projects receive the updated bibliography on their next save or render.
- LIB-10.AC8: Deleting or otherwise losing a referenced library record does not prevent generation of the remaining cited-subset bibliography; the missing key is reported as a warning, and saving and rendering the document still succeed.
- LIB-10.AC9: Generated CSL-JSON contains the surviving record when the project cites its key. If the project cites an alias, saving writes that cited alias as a CSL-JSON entry with the surviving record's public metadata so plain quarto render resolves it without the app; the live preview resolves the same alias.

### LIB-11 — Adopt an existing document's bibliography

Import the bibliography of an existing Quarto document into the global CSL-JSON library and optionally switch the document to its project's generated CSL-JSON without changing its citations.

- Priority: P0; effort: M; milestone: M8
- Dependencies: LIB-02, LIB-03, LIB-04, LIB-07, CORE-06, CORE-10, CORE-01
- Diff risk: HIGH — Rewriting legacy citation keys or bibliography paths could affect every citation in the document.

- LIB-11.AC1: Opening paper.qmd with bibliography: old.bib offers an optional import; declining leaves both files unchanged.
- LIB-11.AC2: Importing maps each legacy key to a global CSL-JSON record and retains that legacy key in the identity mapping, so [@legacy-key] still resolves without editing paper.qmd.
- LIB-11.AC3: If an imported entry duplicates an existing library record under a different key, the legacy key becomes an alias and the document remains unchanged.
- LIB-11.AC4: Switching the document to the generated CSL-JSON bibliography requires explicit confirmation and changes only the bibliography field to the .json path.
- LIB-11.AC5: The original external bibliography file is never modified or deleted by the import.
- LIB-11.AC6: Bibliography files declared in an enclosing _quarto.yml are detected and handled the same way.
- LIB-11.AC7: RTL: Adopting a legacy bibliography named مراجع.bib or ספרים.json displays its filename and Hebrew and Arabic entries correctly. Import preserves original citation keys, and declining the optional switch leaves the RTL document byte-identical.
- LIB-11.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, import the existing bibliography and explicitly switch the bibliography field. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- LIB-11.AC9: After an existing document is explicitly switched to the generated CSL-JSON bibliography, the editor enables format.typst.citeproc: true if citeproc is not already effective, and one undo restores the original YAML.

### LIB-12 — Browse, create, and edit library references

Manage individual references in a library panel and update the derived CSL-JSON bibliography after edits.

- Priority: P0; effort: L; milestone: M8
- Dependencies: LIB-01, LIB-05, LIB-07, CORE-10
- Diff risk: LOW — Metadata edits update derived bibliography data without rewriting document citations.

- LIB-12.AC1: The library panel lists references by author, year, and title, and searches titles, authors, years, keywords, and DOI.
- LIB-12.AC2: Creating a book with title Oral Histories, author Cohen, Dana, and year 2019 stores a valid CSL-JSON book record in the global library and generates a hidden key.
- LIB-12.AC3: Editing the title changes only the corresponding CSL-JSON title field; custom and unrelated fields remain unchanged.
- LIB-12.AC4: Deleting a reference shows how many open or known project documents cite it and requires confirmation; confirmed deletion does not remove citations from documents automatically.
- LIB-12.AC5: An optional advanced CSL-JSON view shows the stored record, validates edits, and rejects invalid CSL-JSON without losing the previous version.
- LIB-12.AC6: RTL: Library author, title, and notes fields use automatic direction with manual RTL/LTR display controls. Search ignores Hebrew niqqud, Arabic harakat, tatweel, and Latin case, and also finds Hebrew and Arabic records through the transliteration defined in LIB-05. Sorting by author or title groups scripts in the order Hebrew, Arabic, Latin, using Intl.Collator with he, ar, and en respectively, and breaks ties by stable internal record ID without changing stored data.
- LIB-12.AC7: Editing a cited reference refreshes the live citation preview through Pandoc citeproc and rewrites the project's CSL-JSON bibliography on the next save or render; the project's .qmd file and unrelated bibliography entries remain unchanged.

### LIB-13 — Qualitative interview and archival sources

Store interviews, personal communications, and archival material as citeable library references.

- Priority: P1; effort: M; milestone: M8
- Dependencies: LIB-01, LIB-12, CORE-10
- Diff risk: LOW — Stores source metadata in the library; citation insertion uses the existing citation format.

- LIB-13.AC1: The user can create an interview record with participant pseudonym P07, interviewer, date, location, and notes; the record is stored in the global CSL-JSON library as type personal_communication with a documented mapping for each field.
- LIB-13.AC2: Archival records store the collection, repository, box, and folder in CSL-JSON archive, archive_location, and custom fields, and those values remain available when the record is reloaded.
- LIB-13.AC3: Searching P07 in citation autocomplete returns the interview, and selecting it inserts a normal citation without exposing a citekey.
- LIB-13.AC4: Interview notes marked as private remain in the local library and are excluded from generated bibliography files.
- LIB-13.AC5: A transcript locator such as transcript p. 4 can be entered through the normal in-flow locator field.
- LIB-13.AC6: RTL: Creating an Arabic interview with participant مشارك and a Hebrew archival source stores both as valid RIS and displays their fields RTL. Searching either name finds the record; private Hebrew or Arabic notes are excluded from CSL-JSON and portable exports.
- LIB-13.AC7: RTL: Creating Arabic and Hebrew interview records stores their original text in the global CSL-JSON library; private notes in either language are excluded from the project bibliography and portable exports.

### LIB-14 — Portable project reference package

Export a portable project containing the cited CSL-JSON references needed to reproduce its documents.

- Priority: P2; effort: M; milestone: Deferred
- Dependencies: LIB-01, LIB-05, LIB-07, LIB-08, LIB-13, CORE-10
- Diff risk: LOW — Creates a copied package; should avoid rewriting original project files.

- LIB-14.AC2: The package includes an identity mapping sufficient to reimport references with the same citekeys.
- LIB-14.AC3: Running quarto render --to typst on the exported document succeeds on a system without the original library.
- LIB-14.AC4: Private interview notes and absolute local attachment paths are excluded from the exported package.
- LIB-14.AC5: Missing referenced images are listed in the export report.
- LIB-14.AC6: RTL: A portable package preserves Hebrew and Arabic document, image, and bibliography filenames and includes the RTL rendering filter, bundled fonts, and font licenses. When the package needs to enable that filter, it asks for consent and adds only relative paths in the exported copy.
- LIB-14.AC7: The exported project retains citeproc: true and its cited-subset CSL-JSON bibliography, and plain quarto render processes its citations with Pandoc citeproc while the app is closed.
- LIB-14.AC8: Exporting a project creates a separate folder containing the original .qmd files byte-for-byte, the project's cited-subset CSL-JSON bibliography, referenced CSL files, and referenced local images; it does not export the entire global library.

### LIB-15 — Add a reference from a DOI

Look up a DOI entered in the library or pasted into an inline citation, and store the resulting reference in the global CSL-JSON library.

- Priority: P1; effort: M; milestone: M8
- Dependencies: LIB-04, LIB-09, LIB-12, CIT-01, CIT-03, CORE-10, CORE-01
- Diff risk: LOW — Adds a library record only; document changes occur only if the user inserts a citation.

- LIB-15.AC1: Entering 10.1000/xyz or https://doi.org/10.1000/xyz normalizes to the same DOI and sends a lookup request.
- LIB-15.AC2: A successful lookup shows the retrieved metadata and saves it as CSL-JSON in the global library only after the user adds it; duplicates follow the existing duplicate-detection flow.
- LIB-15.AC3: No metadata request is sent unless the user explicitly starts a lookup.
- LIB-15.AC4: Offline or not-found responses show an error, leave the library unchanged, and do not affect offline search or editing.
- LIB-15.AC5: The lookup can be started from the inline citation autocomplete when no local result matches, returning the saved reference to the same citation.
- LIB-15.AC6: After typing [@, pasting 10.1000/xyz or https://doi.org/10.1000/xyz starts a lookup and shows the result in the same inline picker; Enter stores the reference as CSL-JSON and selects it, after which the user can type 45 and press Enter to finish with a page locator, without a modal or citation-ID prompt.
- LIB-15.AC7: RTL: A DOI lookup returning Hebrew or Arabic metadata displays each field in its detected direction. Accepting it into a citation in an RTL paragraph returns focus to the same document line and keeps the picker anchored to that citation.
- LIB-15.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, insert a citation obtained by pasting a DOI. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.

### LIB-16 — Bibliographic completeness validation

Check required bibliographic fields for each CSL-JSON reference type on every library write and flag incomplete records without discarding them.

- Priority: P0; effort: M; milestone: M8
- Dependencies: LIB-01
- Diff risk: LOW — Validation flags are stored or displayed with library data and do not rewrite .qmd documents.

- LIB-16.AC1: Books require author or editor, title, issued year, and publisher. A book with only an editor and all other required fields passes; a book missing publisher is flagged for publisher.
- LIB-16.AC2: Article-journal records require author, title, container-title, issued year, and volume or page. A journal article with a volume and no page passes, as does one with a page and no volume; one with neither is flagged for volume or page.
- LIB-16.AC3: Chapter records require author, title, container-title, editor, issued year, and publisher. Removing editor from an otherwise complete chapter flags exactly editor.
- LIB-16.AC4: Thesis records require author, title, issued year, and publisher (the granting institution). Report records require author, title, issued year, and publisher. Webpage records require title and URL, and either author or publisher.
- LIB-16.AC5: Article-newspaper and article-magazine records require title, container-title, and issued year or accessed date. Other CSL types require at least title; for every supported type, the validator applies its documented field-to-CSL-variable mapping.
- LIB-16.AC6: Saving an incomplete record stores it and marks it incomplete in the library UI, showing each missing field inline beside that record. Null values, empty arrays, and whitespace-only strings count as missing. An import containing one complete and one incomplete record stores both; neither is silently dropped.
- LIB-16.AC7: RIS import test: importing a TY  - BOOK record with TI  - Oral Histories but no AU, PY, or PB stores one book record and flags author or editor, issued, and publisher.
- LIB-16.AC8: BibTeX import test: importing @article{x, author={Jane Smith}, title={Methods}, year={2020}} stores one article-journal record and flags container-title and volume or page.
- LIB-16.AC9: CSL-JSON import test: importing a chapter record missing editor stores the chapter and flags editor.
- LIB-16.AC10: Manual entry test: creating a thesis in the library panel without publisher stores it and flags publisher in the library UI.
- LIB-16.AC11: DOI lookup test: accepting a mocked DOI lookup that returns a report without an issued date stores the report and flags issued.
- LIB-16.AC12: Edit test: removing publisher from a complete stored book stores the edit and flags publisher; restoring publisher and saving clears the flag.
- LIB-16.AC13: RTL: A Hebrew book with author כהן, דנה, title היסטוריה שבעל פה, issued 2020, and publisher כתר passes validation, as does an Arabic article-journal with author محمود, علي, title دراسات, container-title مجلة البحوث, issued 2021, and volume 4. If their publishers or journal names are removed, the library shows the missing-field warning inline while displaying the Hebrew and Arabic values in RTL direction.
- LIB-16.AC14: RStudio comparison: Entering or importing an article-journal record that has a title but lacks author, container-title, issued year, and both volume and page produces inline warnings for all missing fields, with 0 modal dialogs. RStudio checks only that a title exists, and only when adding an external citation; this baseline is reconstructed from docs/source, not measured.

### Merged CIT-04 — Suppress author in parenthetical citations

CIT-04 is merged into CIT-02. It is not an active item. Its historical criteria CIT-04.AC1 through CIT-04.AC5 are covered by CIT-02.AC5 and CIT-02.AC6.

## Related PDF and reference-list criteria

### FMT-30 — Bibliography hanging indent and spacing

Configure the hanging indent and spacing of the rendered bibliography, extending the reference-list placement and preview provided by CIT-11. The document-level override for an individual document is stored under editor-layout in its front matter.

- Priority: P0; effort: M; milestone: M8
- Dependencies: CORE-01, CORE-10, FMT-14, CORE-06, CIT-11, LIB-07, PDF-07, PDF-11
- Diff risk: LOW — Stores bibliography layout in project configuration or document metadata without rewriting citations or bibliography data.

- FMT-30.AC1: Setting the bibliography hanging indent to 1.5 em stores that value in the project layout extension configuration and renders every bibliography entry with a 1.5 em hanging indent.
- FMT-30.AC3: Setting bibliography spacing to single changes only bibliography entries, and the CIT-11 live reference-list preview reflects the same indentation and spacing.
- FMT-30.AC4: Resetting the bibliography layout removes the custom settings and restores the default hanging indent; the generated bibliography data and citation keys remain unchanged.
- FMT-30.AC5: RTL: In a bibliography containing Hebrew, Arabic, and English entries, the first line of each entry starts at that entry's Start edge and subsequent lines are indented toward the End edge: Hebrew and Arabic entries start at the right, and English entries start at the left. The controls mirror in RTL UI, and the hanging indent remains consistent on facing pages with alternating Inside and Outside margins.
- FMT-30.AC6: Round trip: Open and save an unmodified fixture containing this feature, including existing layout wrappers and YAML comments; the saved file is byte-identical. Then change the document-level bibliography hanging-indent override from 1.5 em to 2 em; only the touched lines change, plus the minimal blank separators required for a newly inserted block, and list spacing, escapes, footnotes, and unrelated layout settings remain unchanged.
- FMT-30.AC7: Standalone render: After saving, close the app and run plain quarto render paper.qmd in the project; the resulting PDF is visually identical to the app's Typst PDF for the same fixture, with the same page count, text positions, and fonts.
- FMT-30.AC8: RStudio baseline — reconstructed from docs/source, not measured: RStudio takes 3 steps: (1) open the YAML block, (2) add a Typst include, and (3) type a raw Typst show rule for the hanging indent. In this editor, enter the bibliography indent in the layout panel. The editor completes the same task in the editing surface or an inline panel, without a modal dialog.
- FMT-30.AC9: The FMT-14 project extension ships a Lua filter that, for Typst output only, (1) inserts `#set par(hanging-indent: <value>, first-line-indent: 0em)` as the first block inside an existing `#refs` div, or (2) when no `#refs` div exists but the document contains citations, appends an empty `#refs` div holding that rule at the end of the document, which Pandoc citeproc then fills (filters run before citeproc, so they never see the auto-generated bibliography). Reference implementation: evidence/citeproc-hanging-indent/hang2.lua. Test with `citeproc: true` and a 1.5 em setting: fixture t4 (no explicit `#refs`, auto-appended bibliography) and fixture t5 (explicit `::: {#refs}`, CIT-11) each produce a .typ whose refs block begins with that rule, and each PDF shows every entry's second and later lines indented 1.5 em (pg4-1.png for t4).
- FMT-30.AC10: Regression: the generated .typ file contains no `#show bibliography` rule for hanging indent, and the filter is a no-op for non-Typst formats. With the filter disabled, the same fixture renders with no hanging indent (matching the verification baseline pg-1.png); with it enabled, the indent renders (matching pg2-1.png).
- FMT-30.AC11: RTL: in one citeproc bibliography containing both English and Hebrew entries, with per-entry direction set from the first strong character (PDF-11), each entry hangs from its own start side. Hebrew entries begin flush right with continuation lines indented from the right, and English entries begin flush left with continuation lines indented from the left. Verified on the rendered PDF with entries long enough to wrap at least twice.
- FMT-30.AC12: A document with no citations gets no added `#refs` block: rendering fixture t6 (no citations) yields a .typ with no refs block and no hanging-indent rule, and a PDF with no empty bibliography section or heading.
- FMT-30.AC13: Round trip: the `#refs` div the filter adds automatically exists only in the render pipeline and is never written into the .qmd. Opening, rendering, and saving fixture t4 with no edits leaves the .qmd byte-identical, with no `::: {#refs}` added, and an explicit `#refs` div the author wrote (t5) is preserved byte-for-byte.

### PDF-02 — One-click Typst PDF render

Render the current document to PDF through Typst with one button or keyboard shortcut, refreshing the generated CSL-JSON bibliography first.

- Priority: P0; effort: M; milestone: M4 (partial work: M2b)
- Dependencies: CORE-03, PDF-01, LIB-07, PDF-11, CORE-10, CORE-01
- Diff risk: LOW — Rendering passes the format on the command line and must not rewrite document metadata.

- PDF-02.AC1: Clicking PDF or pressing Cmd/Ctrl+Shift+R saves pending changes and, for a document without a custom Typst template, runs quarto render <file> --to typst using a direct process invocation with separate arguments.
- PDF-02.AC2: A document path containing spaces, Hebrew characters, and shell metacharacters renders without invoking a shell or executing part of the filename.
- PDF-02.AC3: The process uses the document or Quarto project directory so relative images, bibliography files, and includes resolve as they do from the terminal.
- PDF-02.AC4: Before rendering, the project's generated CSL-JSON bibliography is refreshed from the global CSL-JSON library to contain exactly the project's cited references; unchanged generated files are not rewritten, and rendering does not require or generate an optional BibLaTeX export.
- PDF-02.AC5: Rendering an existing document whose default format is html produces a PDF via --to typst and leaves the saved front matter unchanged apart from edits the user made.
- PDF-02.AC6: A successful render records the resulting PDF path and enables actions to open the PDF or show it in the file manager.
- PDF-02.AC7: RTL: One-click rendering of a Hebrew or Arabic document applies PDF-11 automatically and produces the expected RTL PDF, including connected Arabic text and embedded Hebrew and Arabic fonts. The source .qmd remains unchanged by the render itself.
- PDF-02.AC8: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, render the fixture. Rendering itself changes no lines; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- PDF-02.AC9: After saving in the app and closing it, plain quarto render <file> uses Pandoc citeproc and renders the same cited references as the app's preview. If the document lacks an effective citeproc setting, PDF-07 applies citeproc for the in-app render without silently changing the file.
- PDF-02.AC10: Rendering a document containing both a valid citation and [@nosuchkey] exits successfully and produces a PDF. The app reports the Pandoc citeproc warning for the missing citation, and a standalone quarto render of the saved document likewise produces a PDF with a warning.

### PDF-11 — RTL Typst PDF output and fonts

Render Hebrew and Arabic documents to Typst PDF with consistent direction, fonts, shaping, and bilingual citations.

- Priority: P0; effort: L; milestone: M2b
- Dependencies: CORE-10, PDF-01, CORE-01
- Diff risk: LOW — Applies directional rendering through a render-time filter; portable setup changes document metadata only after explicit user consent.

- PDF-11.AC1: RTL: Rendering a fixture containing Hebrew, Arabic, and English paragraphs produces right-aligned RTL paragraphs and left-aligned LTR paragraphs matching the editor; explicit dir overrides are honored even when the surrounding document has the opposite direction.
- PDF-11.AC2: RTL: On a system without Hebrew or Arabic fonts installed, bundled Noto Serif Hebrew, Noto Naskh Arabic, and Noto Serif produce a PDF with no missing-glyph warnings; extracted text preserves the logical Hebrew and Arabic characters, including niqqud and Arabic diacritics.
- PDF-11.AC3: RTL: A visual regression test of العربية and لا confirms connected Arabic letterforms and the lam-alef ligature; code blocks within the same document remain LTR.
- PDF-11.AC4: RTL: In Hebrew and Arabic paragraphs, citations (Said 1978, 45), a Hebrew author citation, and a mixed group retain correct parenthesis and punctuation order. A mixed bibliography renders each entry in the direction of its first strong character, with its year and page range ordered correctly.
- PDF-11.AC5: RTL: Rendering applies these settings after preserving the user's existing filters and does not change the .qmd file. An optional Make RTL rendering portable action copies the filter, fonts, and licenses into the project and adds relative Typst metadata only after confirmation; declining leaves the file unchanged.
- PDF-11.AC6: Fidelity: Use a fixture containing - first and * second with one space after each bullet, literal C# and snake_case text without added escapes, an inline footnote ^[note], a reference link [site][ref], an unattributed fenced code block, and the constructs needed by this feature. Opening and saving the unmodified fixture yields a byte-identical file; to test an edit, render the RTL fixture, then separately confirm portable RTL setup. Only the edited lines change, plus the minimal separator lines required when inserting a new block; all other list spacing, escapes, footnotes, links, and code fences remain exactly as written.
- PDF-11.AC7: RTL: Quarto's YAML dir: rtl does not by itself set the direction in the generated Typst document. The renderer therefore determines direction separately for every paragraph and every bibliography entry from its first strong character and emits explicit Typst direction; an explicit per-block override remains respected. With lang: he and dir: rtl, an English paragraph beginning Edward Said discusses המזרח. is rendered LTR with its final period at the right end of the sentence.
- PDF-11.AC8: RTL regression: Render a Hebrew document containing an English APA bibliography entry beginning Said, Edward W. and ending in a period, together with Hebrew and Arabic bibliography entries. In the PDF image, the English entry is LTR and its trailing period appears immediately to the right of its final text, not to the left of Said; the Hebrew and Arabic entries remain RTL.
- PDF-11.AC9: RTL: Typst has no built-in Arabic font. The app bundles Noto Naskh Arabic and configures it as the Arabic font or fallback, so Arabic text uses that font even when the system has no Arabic font or would otherwise choose an unsuitable fallback. The font is licensed under SIL Open Font License 1.1, which permits bundling and redistribution with software; each distributed copy includes the copyright notice and OFL text, and the font is not sold by itself.
- PDF-11.AC10: After the user enables Make RTL rendering portable for a Hebrew or Arabic document, closing the app and running plain quarto render produces the same paragraph and bibliography directions and uses the project-local copies of the RTL filter and Noto fonts. The project copy contains only relative paths and preserves existing user filters.
- PDF-11.AC11: RTL regression: Rendering a Hebrew or Arabic document containing [@nosuchkey] and a valid citation produces a PDF through Pandoc citeproc, retains the valid citation, and displays an isolated missing-citation marker without moving the surrounding punctuation.
