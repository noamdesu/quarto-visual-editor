# Claude Code Kickoff — Quarto Visual Editor, Milestone 2-a

## Repo

github.com/noamdesu/quarto-visual-editor (public, MIT). Clone and work in a feature branch off main — never commit directly to main.

## Source of truth

Read `docs/spec/` first. It contains Lead's approved spec archive: eleven milestones, six hundred seventy-six acceptance criteria, four locked decisions (Pandoc citeproc with CSL-JSON, global library with per-project bibs, R chunks on by default with toggle, system Quarto in Distrobox), the citation model (internal IDs, bracket-bracket trigger, atom nodes with bidi metadata), the bundle format (hidden dot-directory convention), and the IME composition criteria under CORE-10.

Design Clerk's visual contracts live in `docs/design/` — tokens, typography, RTL rules, component specs, six wireframes, and the clickable mock. Treat them as binding for layout and interaction patterns, not pixel-perfect. Deviations need a one-line rationale in the commit message.

## Stack

TypeScript frontend with Tiptap on ProseMirror for the editor surface. Tauri 2 Rust backend for file system, Quarto/Typst process spawning, bibliography store, and IPC commands. Do not write the visual editor in Rust.

## Target runtime

Quarto 2.0 pre-release nightlies, pinned to the current nightly SHA recorded in `docs/spec/runtime-pin.md`. Re-verify RTL citeproc and landscape findings against this pinned version before building on them. The q2 MCP server (`q2 mcp`) is available — use it for render and validation calls where possible rather than raw CLI shell-outs.

## MCP workflow

All tool orchestration, file operations beyond the editor buffer, and external process calls go through MCP servers. Define the MCP tool surface in `mcp/tools.json` before writing implementation code. The Tauri commands and the q2 MCP server are the two primary integrations.

## Rules

1. License scan every dependency for MIT compatibility before the first commit. Flag anything GPL or AGPL. No exceptions.
2. Verify round-trip fidelity hands-on: every visual edit must serialize to clean, readable qmd that `quarto render` accepts without warnings. Do not trust generated tests alone.
3. Halt after milestone 2-b — the first shippable build with RTL editing, the inline picker, locators, and Hebrew-Arabic PDF. Do not start 2-c without explicit review.

## Milestone 2-a scope

RTL editing core (start-end alignment, inside-outside margins, bidi isolation on citation nodes), the bracket-bracket citation trigger with structured search (author-year-title, not raw keys), inline locator attachment, and the IME composition guard with the seven Splitter criteria.

## Out of scope for this pass

Zotero sync (RIS import only for v1), Design Clerk wireframes (integrate when they land in `docs/design/`), collaboration features.

Begin by reading the spec, confirming the runtime pin, and scaffolding the repo structure. Report your plan before writing code.