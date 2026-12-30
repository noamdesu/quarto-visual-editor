-- From the spec's rtl-direction2.lua (Typst only). Register at pre-quarto: by
-- post-quarto, Quarto 2 has already turned citations into plain text.
-- 1) Paragraph/heading direction is decided HERE, where Cite/Code/Math are still
--    visible: explicit dir on an enclosing div or the block wins; otherwise the first
--    strong character of the block, ignoring citations, notes, inline code and math.
-- 2) Bibliography entries (created later by citeproc) get direction from the Typst
--    show rule in rtl-entries.typ, injected at the top of the document.
local here = pandoc.path.directory(PANDOC_SCRIPT_FILE)
-- Letters only: digits, marks and punctuation don't decide a direction. rtl-entries.typ
-- applies the same rule, and fixtures/rtl/direction-cases.json checks both.
local RTL_LETTERS = {
  { 0x05D0, 0x05F2 }, { 0x0620, 0x064A }, { 0x066E, 0x066F }, { 0x0671, 0x06D3 }, { 0x06D5, 0x06D5 },
  { 0x06EE, 0x06EF }, { 0x06FA, 0x06FC }, { 0x06FF, 0x06FF }, { 0x0750, 0x077F }, { 0x08A0, 0x08C9 },
  { 0xFB1D, 0xFDFC }, { 0xFE70, 0xFEFC },
}
local LTR_LETTERS = {
  { 0x41, 0x5A }, { 0x61, 0x7A }, { 0xC0, 0xD6 }, { 0xD8, 0xF6 }, { 0xF8, 0x2AF }, -- Latin
  { 0x0370, 0x0373 }, { 0x0376, 0x037D }, { 0x0386, 0x0386 }, { 0x0388, 0x03FF }, { 0x1F00, 0x1FBC }, -- Greek
  { 0x0400, 0x0481 }, { 0x048A, 0x052F }, -- Cyrillic
  { 0x0531, 0x0556 }, { 0x0561, 0x0587 }, -- Armenian
  { 0x0904, 0x0939 }, -- Devanagari
  { 0x10A0, 0x10FF }, -- Georgian
  { 0x1E00, 0x1EFF }, -- Latin with transliteration marks
  { 0x3041, 0x3096 }, { 0x30A1, 0x30FA }, { 0x3400, 0x4DBF }, { 0x4E00, 0x9FFF }, { 0xAC00, 0xD7A3 }, -- CJK
}
local function within(c, ranges)
  for _, r in ipairs(ranges) do if c >= r[1] and c <= r[2] then return true end end
  return false
end
local function strong(s)
  for _, c in utf8.codes(s) do
    if within(c, RTL_LETTERS) then return 'rtl' end
    if within(c, LTR_LETTERS) then return 'ltr' end
  end
end
local function inl_dir(inlines)
  local d
  pandoc.Inlines(inlines):walk({
    Cite = function(_) return {} end, Note = function(_) return {} end, Code = function(_) return {} end, Math = function(_) return {} end,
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
    elseif b.t == 'CodeBlock' then out:extend(wrap(b, 'ltr')) -- code never follows the document direction
    else out:insert(b) end
  end
  return out
end
-- Quarto joins a mainfont list into one family name, so the fallback list is set here:
-- the user's own main font first, then the bundled Latin, Hebrew and Arabic fonts.
local function font_rule(meta)
  local fonts, seen = {}, {}
  local function add(name)
    if name ~= '' and not seen[name] then
      seen[name] = true
      fonts[#fonts + 1] = '"' .. name:gsub('\\', '\\\\'):gsub('"', '\\"') .. '"'
    end
  end
  local main = meta.mainfont
  if main and pandoc.utils.type(main) == 'List' then
    for _, m in ipairs(main) do add(pandoc.utils.stringify(m)) end
  elseif main then add(pandoc.utils.stringify(main)) end
  for _, n in ipairs({ 'Noto Serif', 'Noto Serif Hebrew', 'Noto Naskh Arabic' }) do add(n) end
  return '#set text(font: (' .. table.concat(fonts, ', ') .. '))'
end
function Pandoc(doc)
  if not quarto.doc.is_format('typst') then return nil end
  local f = io.open(pandoc.path.join({here, 'rtl-entries.typ'}), 'r'); local code = f:read('a'); f:close()
  doc.blocks = process(doc.blocks, nil):walk({ Code = function(c)
    return { pandoc.RawInline('typst', '#text(dir: ltr)['), c, pandoc.RawInline('typst', ']') }
  end, Span = function(span)
    -- Pandoc drops the direction of a phrase. Typst sets a run with another direction apart from the text around it.
    local d = span.attributes.dir
    if d ~= 'rtl' and d ~= 'ltr' then return nil end
    span.attributes.dir = nil
    return { pandoc.RawInline('typst', '#text(dir: ' .. d .. ')['), span, pandoc.RawInline('typst', ']') }
  end })
  doc.blocks:insert(1, pandoc.RawBlock('typst', code))
  doc.blocks:insert(1, pandoc.RawBlock('typst', font_rule(doc.meta)))
  return doc
end
