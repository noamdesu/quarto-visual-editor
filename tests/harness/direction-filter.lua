-- Runs the shared direction cases through the real rtl.lua, without rendering.
-- Usage: pandoc lua direction-filter.lua <rtl.lua> <cases.json>
local filter, cases = arg[1], arg[2]
PANDOC_SCRIPT_FILE = filter
quarto = { doc = { is_format = function(format) return format == 'typst' end } }
dofile(filter)

local make = {
  text = function(run) return pandoc.Str(run.text) end,
  citation = function() return pandoc.Cite({ pandoc.Str('Said') }, { pandoc.Citation('said1978', 'AuthorInText') }) end,
  code = function() return pandoc.Code('x') end,
  note = function() return pandoc.Note({ pandoc.Para({ pandoc.Str('Smith') }) }) end,
  math = function() return pandoc.Math('InlineMath', 'x') end,
}
local file = assert(io.open(cases, 'r'))
local results = {}
for i, case in ipairs(pandoc.json.decode(file:read('a'), false)) do
  local inlines = {}
  for _, run in ipairs(case.runs) do inlines[#inlines + 1] = make[run.kind](run) end
  local block = pandoc.Para(inlines)
  if case.own ~= 'auto' then block = pandoc.Div({ block }, pandoc.Attr('', {}, { dir = case.own })) end
  if type(case.container) == 'string' then block = pandoc.Div({ block }, pandoc.Attr('', {}, { dir = case.container })) end
  local found
  Pandoc(pandoc.Pandoc({ block })):walk({ RawBlock = function(raw)
    found = raw.text:match('^#%[#set text%(dir: (%a+)%)') or found
  end })
  -- Where the filter writes nothing, Typst keeps the document's direction.
  results[i] = found or (type(case.document) == 'string' and case.document) or 'ltr'
end
print(pandoc.json.encode(results))
