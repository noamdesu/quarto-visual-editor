# Writers never need Markdown

Approved by Noam Sellam, 2027-01-02.

Files stay standard Quarto Markdown, but a writer must never need to type or read it, so Markdown never appears on screen unless the writer asks to see it. Every feature is judged by this. A part that can't be edited visually yet appears formatted and locked, with a way to show its source; a part the editor can't read appears as a plain notice with the same way in.

The picker therefore opens with `[[`, not with the spec's `[@`, which is Markdown. `\\` does the same, because `[` needs Shift on the Arabic layout and `\` needs none on the English, Hebrew or Arabic one. `[@` and Ctrl+Shift+F8 still work, as CIT-01 requires, but the app doesn't promote them.

## Considered options

- Raw blocks, which M1 built: whatever can't be edited visually is shown and edited as its source. Rejected because most documents have a heading or a list, so every writer would meet Markdown.
- `@` as the trigger: needs Shift on all three layouts, and appears in addresses.
- `;;` and `//`: need Shift on the Arabic layout, and are easy to type by accident or in a web address.

## Consequences

- Documents become visual in M1b, a milestone of its own before M2a, which brings parts of M3 and M5 forward and delays citations.
- Code cells still show their code, without the fences.
- Whatever the trigger, the file holds the standard form, such as `[@smith2020]`.
- The picker takes nothing unless the writer presses Enter or Tab, so brackets typed for another reason stay as typed.
