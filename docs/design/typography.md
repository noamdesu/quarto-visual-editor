# Typography — Quarto Visual Editor: font stacks, licenses, type scale, per-script line heights, and mixed-script handling.

## 1. Bundled Prose Fonts (Locked in Spec Section 4)

Per `/workspace/quarto-editor/spec/quarto-editor-spec.md` (Section 4), the editor **bundles three static serif font families** in `src-tauri/resources/fonts/` (Regular 400 and Bold 700, plus Italic where applicable) and loads them via local `@font-face` rules so the writing surface matches the Typst PDF output with zero system-font drift:

| Script | Font Family | License | Role & Why |
|---|---|---|---|
| **Hebrew** | **Noto Serif Hebrew** | SIL Open Font License 1.1 | Clean scholarly serif designed for long-form Hebrew prose, matches Typst PDF output (`/workspace/quarto-editor/verification/fmt-17-line-spacing/FINDINGS.md`), supports nikud/cantillation cleanly. |
| **Arabic** | **Noto Naskh Arabic** | SIL Open Font License 1.1 | Traditional Naskh book proportions for academic Arabic prose; readable at 16–18 px with diacritics (tashkeel); explicitly avoids Kufi fallback (`/workspace/quarto-editor/verification/rtl-citeproc/FINDINGS.md`). |
| **Latin & Numerals** | **Noto Serif** | SIL Open Font License 1.1 | Harmonized x-height, stroke contrast, and shared numerals alongside Noto Serif Hebrew and Noto Naskh Arabic. |

### Optional User-Selectable Prose Alternatives (All SIL OFL 1.1)
- **Frank Ruhl Libre** (Hebrew serif — classic Israeli academic/book feel; note: Regular/Medium/Bold, pairs well with Noto Serif or EB Garamond).
- **Amiri** (Arabic Naskh serif — beloved for classical Arabic/Middle Eastern studies; needs slightly larger `line-height: 1.9` due to tall vertical ligatures).

## 2. UI Chrome & Code Font Stacks (All SIL OFL 1.1)

UI chrome (toolbar, file browser, picker, Styles pane, trust banner) uses a crisp geometric/humanist sans-serif that stays visually distinct from document prose:

| Surface | Recommended Stack | License | Notes |
|---|---|---|---|
| **UI Chrome** | `'IBM Plex Sans Hebrew', 'IBM Plex Sans Arabic', 'Inter', system-ui, sans-serif` | SIL OFL 1.1 (IBM Plex & Inter) | Harmonized metrics across Hebrew, Arabic, and Latin; clear tabular numerals (`font-variant-numeric: tabular-nums`) for years, page numbers, and spacing inputs. Alternative all-Noto UI stack: `'Noto Sans Hebrew', 'Noto Sans Arabic', 'Noto Sans'`. |
| **Code Cells & Source Mode** | `'JetBrains Mono', 'IBM Plex Mono', ui-monospace, monospace` | SIL OFL 1.1 | Distinct `0`/`O`, `1`/`l`, crisp R syntax readability; always rendered LTR (`dir="ltr"`). |

## 3. Type Scale

| Token | Size | Weight | Usage |
|---|---|---|---|
| `--text-doc-title` | `34px` | 700 | Document title (H0 / YAML title header) |
| `--text-h1` | `30px` | 700 | Section heading 1 (`#`) |
| `--text-h2` | `24px` | 600 | Section heading 2 (`##`) |
| `--text-h3` | `20px` | 600 | Section heading 3 (`###`) |
| `--text-h4` | `18px` | 600 | Section heading 4 (`####`) |
| `--text-prose` | `17px` | 400 | Primary writing surface body prose |
| `--text-ui` | `14px` | 400 / 500 | Picker titles, sidebar items, primary inputs |
| `--text-sm` | `13px` | 400 / 500 | Toolbar controls, Styles pane labels, trust banner |
| `--text-xs` | `12px` | 400 / 500 | Picker metadata (author/year), status bar, badges |
| `--text-2xs` | `11px` | 500 | Keyboard hints (`↵`, `Esc`), section overlines |

## 4. Per-Script Line Heights & Optical Sizing

Hebrew, Arabic, and Latin have different vertical metrics. A single line-height either cramps Arabic or looks floaty in English:

| Paragraph Primary Script | CSS `line-height` | Rationale |
|---|---|---|
| **Latin** (`lang="en"`) | `1.65` (`--leading-prose-latin`) | Comfortable scholarly reading rhythm at 17 px. |
| **Hebrew** (`lang="he"`) | `1.72` (`--leading-prose-hebrew`) | Hebrew square characters have taller visual cap-height than Latin lowercase; aligns with `/workspace/quarto-editor/verification/fmt-17-line-spacing/FINDINGS.md` where 11 pt Noto Serif Hebrew has a 15.00 pt default baseline vs. 14.39 pt Latin. |
| **Arabic** (`lang="ar"`) | `1.85` (`--leading-prose-arabic`) | Naskh ascenders, descending loops, and optional tashkeel (harakat) collide below 1.80. |
| **UI Chrome** | `1.45` (`--leading-ui`) | Compact, scannable picker rows and sidebars. |
| **Code Cells** | `1.55` (`--leading-code`) | Clean R code readability at 13.5 px monospace. |

### Optical Size Balance in Mixed-Script Runs
- When Latin citations (e.g., `(Said 1978, 45)`) sit inside Hebrew or Arabic prose, **do not shrink the citation chip font below `0.94em`** (~16 px inside 17 px prose). Shrinking further makes years and page numbers hard to scan.
- Use `unicode-range` in `@font-face` declarations so Hebrew (`U+0590-05FF`), Arabic (`U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF`), and Latin (`U+0000-00FF, U+0100-024F`) automatically pick their dedicated bundled font without manual span wrapping.
- **Arabic `size-adjust`:** Apply `size-adjust: 105%` on the `@font-face` for Noto Naskh Arabic if optical testing shows Arabic glyphs appearing slightly smaller than adjacent Hebrew/Latin at 17 px (verify in WebKitGTK).

## 5. Measure (Writing Column Width)
- **Ideal measure:** `66ch` (`--measure-prose-ideal`), capped at `720px` (`--measure-prose-max`).
- **Minimum comfortable measure:** `58ch` before sidebars auto-collapse at narrower widths (see the Window Layout section of `component-specs.md`).
- **Generous breathing room:** At least `48px` inline padding on each side of the prose column on desktop so the writing surface feels like a sheet of paper in a calm notes app.

## 6. Mixed-Script Runs

- Latin citations inside Hebrew or Arabic prose inherit the prose font stack at no less than `0.94em`; the `unicode-range` rules choose the matching font for each character automatically.
- Each paragraph chooses its line height from its own script (`data-script="he"`, `"ar"`, or `"la"`). A single embedded English citation does not change the paragraph's line height.
- Page ranges, years, and bibliographic keys use the shared Western numerals in Noto Serif on the writing surface, and tabular numerals in UI controls (`font-variant-numeric: tabular-nums`).
- Isolate each citation, and each individual cite within a multi-cite, with `<bdi>` as specified in `rtl-rules.md`. Do not insert invisible directional control characters into saved `.qmd` files.
- Code cells remain left-to-right and monospace regardless of the surrounding prose script.