# How Quarto 2 reads Markdown

Quarto 2 decides what is valid, and it differs from Pandoc and CommonMark. Ask it before deciding what the editor shows or writes:

```sh
npm run -s quarto-read -- --outline '- a\n  > b'     # *[(a) >[(b)]]
```

`\n` is a line ending there; for a tab, use the shell's `$'\t'`. Without `--outline` it prints the whole tree.

These were confirmed with 2.0.56. After an upgrade, ask again.

## Refused

One of these anywhere, and the whole document isn't rendered.

| Markdown | Instead |
|---|---|
| `***a***`, `*a **b***`: three stars together | `**_a_**`, `*a __b__*` |
| `_a_b`: `_` closing beside a letter | `*a*b` |
| `"a`, `*a`, `$a`, `[a`: left open | escape it |
| `> one\n> b>`: a `>` that ends a later line of a quote | not handled yet |
| `- a\n10)  b`: a two-digit number and two blanks right below another block | keep the blank line |
| `- a\n\n      code`: indented code in an item | a fence |
| `-\n\n  b`: an empty item, then its text | |
| `# a {.b #x}`, `# a {k=v .b}`, `# a {- .b}`, `# a {#x-א}`: an attribute list in another order, `-` with more, or a name that isn't ASCII | `{#x .b k=v}`, `{.unnumbered .b}` |
| `# a {#x} ##`: attributes before closing hashes | `# a {#x}` |

## Read otherwise than it looks

| Markdown | Read as |
|---|---|
| `a. x`, `(1) x`, `#. x` | plain text: only `-`, `*`, `+`, `1.` and `1)` start an item |
| `-` and a tab | no list |
| `a\n2. b` | one paragraph: only a list that starts with 1 may follow text directly |
| `1. a\n  2. b` | one item: a number that is set in goes on the text above |
| `- a\n - b` | two items of one list |
| `- a\n\n b` | the list ends: text has to stand under the item's text |
| `^a b^` | plain text: a blank in superscript or subscript has to be `\ ` |
| `-_a_`, `b,_a_` | plain text, though `*a*` and `__a__` work there |
| `a\n===` | one paragraph, with the `===` as text: only `#` makes a heading |
| `a\n---` | a paragraph and a rule |
| `# a $x${#b}`, `# a *b*{.c}` | the attributes are the heading's. After code, a link or a span they belong to that |
| `a\n# b\nc` | a heading between two paragraphs, unless the line is inside code or math |
| `\| a \|\n\|---\|\n\| b \|\n# h` | a table whose last row is `# h`: a pipe table ends only at a blank line |
| ``# a `b\nc` d`` | one heading: code that starts in it may run over its line, though other constructs may not |
| `{dir="rtl" dir="ltr"}` | the last one counts |
| `@a [x]{.b}` | one citation: a line ending, or `<!-- -->` in a heading, keeps the span out of it |
| `# a #` | a heading whose text is `a #` |

## Lines that leave out their prefix

A paragraph may go on without the `>` or the indent, but only without all of them.

| Markdown | Read as |
|---|---|
| `> - a\nb` | `b` goes on the item |
| `> - a\n> b` | `b` is a paragraph after the list |
| `> # h\nb` | `b` is outside the quote |
| `> a\n>\nb` | `b` is a second paragraph **in** the quote |
| `> a\n\n> b` | two quotes, but inside an item they become one |

The editor keeps a block locked where its structure is in doubt (`src/editor/blocks.ts`).
