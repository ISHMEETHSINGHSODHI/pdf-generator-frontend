// Element defaults mirror the backend normaliser (rendering/layout.py), so what
// the designer shows before saving matches what the server stores.

export const PX_PER_MM = 96 / 25.4
export const PX_PER_PT = 96 / 72

export const PAGE_SIZES = {
  A3: [297, 420],
  A4: [210, 297],
  A5: [148, 210],
  A6: [105, 148],
  LETTER: [215.9, 279.4],
  LEGAL: [215.9, 355.6],
}

export function pageDimensions(page) {
  let w, h
  if (page.size === 'CUSTOM') {
    w = Math.min(page.width_mm, page.height_mm)
    h = Math.max(page.width_mm, page.height_mm)
  } else {
    ;[w, h] = PAGE_SIZES[page.size] || PAGE_SIZES.A4
  }
  return page.orientation === 'landscape' ? [h, w] : [w, h]
}

export const RESERVED_KEYS = ['format', 'dpi', 'file_name', 'data', 'inline']
// Value checks for text fields; mirror VALIDATORS in rendering/layout.py
export const VALIDATORS = {
  none: { label: 'No check' },
  epic: { label: 'EPIC number (letters + digits)', sample: 'PBA2405355', regex: /^(?=.*[A-Za-z])(?=.*[0-9])[A-Za-z0-9]{4,20}$/ },
}

export const DATA_TYPES = [
  { value: 'string', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'currency', label: 'Currency' },
  { value: 'date', label: 'Date' },
]

export const defaultTextStyle = (font = 'Noto Sans') => ({
  font_family: font,
  font_size: 11,
  min_font_size: 6,
  bold: false,
  italic: false,
  underline: false,
  uppercase: false,
  color: '#000000',
  background_color: null,
  align: 'left',
  valign: 'top',
  line_height: 1.2,
  letter_spacing: 0,
  overflow: 'wrap',
  padding_mm: 0,
  border_color: null,
  border_width_mm: 0,
})

export const defaultTableStyle = (font = 'Noto Sans') => ({
  ...defaultTextStyle(font),
  font_size: 9,
  header_bold: true,
  header_color: '#000000',
  header_background: '#eeeeee',
  border_color: '#999999',
  border_width_mm: 0.2,
  cell_padding_mm: 1,
  stripe_color: null,
})

const rid = () => Math.random().toString(36).slice(2, 7)

export function slugKey(text) {
  let k = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^[^a-z]+/, '')
    .replace(/_+/g, '_')
    .slice(0, 50)
  return k
}

export function uniqueKey(base, elements, ignoreId) {
  const used = new Set(elements.filter((e) => e.id !== ignoreId && e.key).map((e) => e.key))
  let key = slugKey(base) || 'field'
  if (RESERVED_KEYS.includes(key)) key = `${key}_value`
  let n = 2
  let candidate = key
  while (used.has(candidate)) candidate = `${key}_${n++}`
  return candidate
}

/** Create a new element centred-ish on the page. */
export function createElement(type, page, elements, font) {
  const [pw, ph] = [page.width_mm, page.height_mm]
  const z = elements.reduce((m, e) => Math.max(m, e.z || 0), 0) + 1
  // cascade new elements so they don't land on top of each other
  const step = (elements.length % 8) * 6
  const place = (w, h) => ({
    x: round(Math.max(0, Math.min(pw - w, (pw - w) / 2 - 21 + step))),
    y: round(Math.max(0, Math.min(ph - h, ph * 0.12 + step))),
    w: Math.min(w, pw),
    h: Math.min(h, ph),
  })
  const base = { id: `${type}_${rid()}`, type, z, rotation: 0 }

  switch (type) {
    case 'text':
      return { ...base, ...place(70, 10), mode: 'static', content: 'Text', style: defaultTextStyle(font) }
    case 'variable_text':
      return {
        ...base,
        type: 'text',
        ...place(70, 10),
        mode: 'variable',
        key: uniqueKey('field', elements),
        data_type: 'string',
        validate_as: 'none',
        required: false,
        max_length: 500,
        default: null,
        format: {},
        style: defaultTextStyle(font),
      }
    case 'image':
      return { ...base, ...place(40, 25), mode: 'static', asset_id: null, fit: 'contain', opacity: 1 }
    case 'table':
      return {
        ...base,
        ...place(Math.min(170, pw - 20), 60),
        mode: 'variable',
        key: uniqueKey('items', elements),
        required: false,
        max_rows: 10,
        show_header: true,
        columns: [
          { key: 'item', label: 'Item', width_mm: null, data_type: 'string', align: 'left', max_length: 200, format: {} },
          { key: 'qty', label: 'Qty', width_mm: 20, data_type: 'number', align: 'right', max_length: 200, format: {} },
          { key: 'amount', label: 'Amount', width_mm: 35, data_type: 'currency', align: 'right', max_length: 200, format: { currency: 'INR' } },
        ],
        style: defaultTableStyle(font),
      }
    case 'rect':
      return { ...base, type: 'shape', shape: 'rect', mode: 'static', ...place(50, 30), style: { fill_color: null, border_color: '#000000', border_width_mm: 0.3, radius_mm: 0 } }
    case 'ellipse':
      return { ...base, type: 'shape', shape: 'ellipse', mode: 'static', ...place(30, 30), style: { fill_color: null, border_color: '#000000', border_width_mm: 0.3, radius_mm: 0 } }
    case 'line':
      return { ...base, type: 'shape', shape: 'line', mode: 'static', ...place(100, 0), style: { fill_color: null, border_color: '#000000', border_width_mm: 0.3, radius_mm: 0 } }
    case 'qrcode':
      return { ...base, ...place(25, 25), mode: 'static', content: 'https://example.com', style: { color: '#000000', background_color: '#ffffff', error_correction: 'm' } }
    default:
      throw new Error(`Unknown element type ${type}`)
  }
}

export const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d

export function elementLabel(el) {
  if (el.label) return el.label
  if (el.mode === 'variable' && el.key) return `{${el.key}}`
  if (el.type === 'text') return (el.content || 'Text').slice(0, 30)
  if (el.type === 'shape') return el.shape[0].toUpperCase() + el.shape.slice(1)
  if (el.type === 'qrcode') return 'QR code'
  if (el.type === 'image') return 'Image'
  return el.type
}

export function variableFields(layout) {
  return (layout?.elements || []).filter((e) => e.mode === 'variable' && e.key)
}

/**
 * Map server error keys like "elements[3].style.color" to
 * { page: {...}, byElement: {elementId: [{path, messages}]}, other: [...] }
 */
export function groupLayoutErrors(errors, elements) {
  const out = { page: [], byElement: {}, other: [] }
  if (!errors) return out
  for (const [path, msgs] of Object.entries(errors)) {
    const list = Array.isArray(msgs) ? msgs : [String(msgs)]
    const m = path.match(/^elements\[(\d+)\]\.?(.*)$/)
    if (m) {
      const el = elements[Number(m[1])]
      const id = el ? el.id : `#${m[1]}`
      ;(out.byElement[id] ||= []).push({ path: m[2] || '(element)', messages: list })
    } else if (path.startsWith('page')) {
      out.page.push({ path, messages: list })
    } else {
      out.other.push({ path, messages: list })
    }
  }
  return out
}
