-- Landscape sections: ::: {.landscape} ... ::: (Typst only).
-- #set page(flipped:) starts a new page when the orientation changes.
local function has(el, cls)
  for _, c in ipairs(el.classes) do if c == cls then return true end end
  return false
end
function Div(el)
  if not quarto.doc.is_format('typst') then return nil end
  if has(el, 'landscape') then
    local out = { pandoc.RawBlock('typst', '#set page(flipped: true)') }
    for _, b in ipairs(el.content) do out[#out+1] = b end
    out[#out+1] = pandoc.RawBlock('typst', '#set page(flipped: false)')
    return out
  end
  return nil
end
