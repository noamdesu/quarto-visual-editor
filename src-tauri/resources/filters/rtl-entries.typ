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
      if c.match(regex("[\\p{Hebrew}\\p{scx=Arabic}]")) != none { return rtl }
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
