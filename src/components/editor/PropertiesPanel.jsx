import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, AlertTriangle, ArrowDownToLine, ArrowUpToLine,
  Bold, ChevronDown, ChevronUp, Copy, CaseUpper, ImagePlus, Italic, Lock, Plus, Trash2, Underline,
  AlignVerticalJustifyStart, AlignVerticalJustifyCenter, AlignVerticalJustifyEnd, Variable,
} from 'lucide-react'
import { ColorField, Field, NumField, SelectField, Segmented, TextField, Toggle, ToggleButtons } from './fields'
import { DATA_TYPES, RESERVED_KEYS, VALIDATORS, slugKey, uniqueKey } from '../../lib/elements'

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'JPY']
const DATE_PATTERNS = [
  { value: '%d-%m-%Y', label: '27-11-2026' },
  { value: '%d/%m/%Y', label: '27/11/2026' },
  { value: '%d %b %Y', label: '27 Nov 2026' },
  { value: '%d %B %Y', label: '27 November 2026' },
  { value: '%B %d, %Y', label: 'November 27, 2026' },
  { value: '%Y-%m-%d', label: '2026-11-27' },
]
const TYPE_NAMES = { text: 'Text', image: 'Image', table: 'Table', shape: 'Shape', qrcode: 'QR code' }

function keyProblem(key, el, elements) {
  if (!key) return 'Required.'
  if (!/^[a-z][a-z0-9_]{0,49}$/.test(key)) return 'Start with a letter; use a-z, 0-9, _.'
  if (RESERVED_KEYS.includes(key)) return `"${key}" is reserved.`
  if (elements.some((e) => e.id !== el.id && e.key === key)) return 'Another field already uses this key.'
  return null
}

export default function PropertiesPanel({ el, elements, page, fonts, assetsById, errors, onChange, onStyle, onDelete, onDuplicate, onZ, onPickAsset }) {
  const set = (patch, coalesce) => onChange(patch, coalesce)
  const isVar = el.mode === 'variable'
  const canSwitchMode = ['text', 'image', 'qrcode'].includes(el.type)

  const switchMode = (mode) => {
    if (mode === el.mode) return
    if (mode === 'variable') {
      const base = el.type === 'text' ? slugKey(el.content) || 'field' : el.type === 'image' ? 'image' : 'qr_value'
      const patch = { mode, key: uniqueKey(base, elements, el.id), required: false }
      if (el.type === 'text') Object.assign(patch, { data_type: 'string', max_length: 500, default: null, format: {} })
      if (el.type === 'qrcode') Object.assign(patch, { max_length: 1000 })
      set(patch)
    } else {
      const patch = { mode }
      if (el.type === 'text' && !el.content) patch.content = el.key ? el.key.replace(/_/g, ' ') : 'Text'
      if (el.type === 'qrcode' && !el.content) patch.content = 'https://example.com'
      set(patch)
    }
  }

  return (
    <div className="text-sm">
      <div className="panel-section flex items-center gap-2">
        <span className="font-semibold">{el.type === 'shape' ? el.shape[0].toUpperCase() + el.shape.slice(1) : TYPE_NAMES[el.type]}</span>
        {isVar && <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-indigo-700">variable</span>}
        <div className="ml-auto flex">
          <button className="icon-btn" title="Bring to front" onClick={() => onZ('front')}><ArrowUpToLine size={15} /></button>
          <button className="icon-btn" title="Forward" onClick={() => onZ('up')}><ChevronUp size={15} /></button>
          <button className="icon-btn" title="Backward" onClick={() => onZ('down')}><ChevronDown size={15} /></button>
          <button className="icon-btn" title="Send to back" onClick={() => onZ('back')}><ArrowDownToLine size={15} /></button>
          <button className="icon-btn" title="Duplicate (Ctrl+D)" onClick={onDuplicate}><Copy size={15} /></button>
          <button className="icon-btn text-red-600" title="Delete (Del)" onClick={onDelete}><Trash2 size={15} /></button>
        </div>
      </div>

      {errors?.length > 0 && (
        <div className="panel-section bg-red-50">
          {errors.map((e, i) => (
            <p key={i} className="flex gap-1.5 text-xs text-red-700">
              <AlertTriangle size={13} className="mt-0.5 shrink-0" />
              <span><b>{e.path}</b>: {e.messages.join(' ')}</span>
            </p>
          ))}
        </div>
      )}

      {canSwitchMode && (
        <div className="panel-section">
          <Segmented
            label="Content"
            value={el.mode}
            onChange={switchMode}
            options={[
              { value: 'static', label: 'Permanent', icon: Lock },
              { value: 'variable', label: 'Variable (from API)', icon: Variable },
            ]}
          />
        </div>
      )}

      {/* ── content / field definition ─────────────────────────── */}
      <div className="panel-section space-y-3">
        {el.type === 'text' && !isVar && (
          <Field label="Text">
            <textarea className="input min-h-20 resize-y" value={el.content ?? ''} maxLength={5000} onChange={(e) => set({ content: e.target.value }, `content-${el.id}`)} />
          </Field>
        )}

        {isVar && <VariableFieldEditor el={el} elements={elements} set={set} />}

        {el.type === 'image' && !isVar && (
          <Field label="Image">
            {el.asset_id && assetsById[el.asset_id] ? (
              <div className="flex items-center gap-2">
                <img src={assetsById[el.asset_id].url} alt="" className="checker h-14 w-20 rounded border border-slate-200 object-contain" />
                <button className="btn btn-secondary" onClick={() => onPickAsset((a) => set({ asset_id: a.id }))}>Change</button>
              </div>
            ) : (
              <button className="btn btn-secondary w-full" onClick={() => onPickAsset((a) => set({ asset_id: a.id }))}>
                <ImagePlus size={15} /> Choose image
              </button>
            )}
          </Field>
        )}

        {el.type === 'image' && (
          <div className="grid grid-cols-2 gap-2">
            <SelectField label="Fit" value={el.fit} onChange={(v) => set({ fit: v })} options={[{ value: 'contain', label: 'Contain' }, { value: 'cover', label: 'Cover (crop)' }, { value: 'fill', label: 'Stretch' }]} />
            <NumField label="Opacity" value={el.opacity ?? 1} min={0} max={1} step={0.1} onChange={(v) => set({ opacity: v }, `op-${el.id}`)} />
          </div>
        )}

        {el.type === 'qrcode' && !isVar && (
          <TextField label="QR content" value={el.content} maxLength={2000} onChange={(v) => set({ content: v }, `content-${el.id}`)} />
        )}

        {el.type === 'table' && <TableEditor el={el} set={set} />}

        {el.type === 'shape' && (
          <SelectField label="Shape" value={el.shape} onChange={(v) => set({ shape: v, ...(v === 'line' ? {} : { h: Math.max(el.h, 5), w: Math.max(el.w, 5) }) })} options={[{ value: 'rect', label: 'Rectangle' }, { value: 'ellipse', label: 'Ellipse' }, { value: 'line', label: 'Line' }]} />
        )}

        <TextField label="Layer name (optional)" value={el.label} maxLength={100} onChange={(v) => set({ label: v || undefined }, `label-${el.id}`)} />
      </div>

      {/* ── position ───────────────────────────────────────────── */}
      <div className="panel-section">
        <div className="panel-title">Position & size (mm)</div>
        <div className="grid grid-cols-2 gap-2">
          <NumField label="X" value={el.x} min={0} max={page.width_mm - el.w} onChange={(v) => set({ x: v }, `pos-${el.id}`)} />
          <NumField label="Y" value={el.y} min={0} max={page.height_mm - el.h} onChange={(v) => set({ y: v }, `pos-${el.id}`)} />
          <NumField label="Width" value={el.w} min={el.type === 'shape' ? 0 : 0.5} max={page.width_mm - el.x} onChange={(v) => set({ w: v }, `size-${el.id}`)} />
          <NumField label="Height" value={el.h} min={el.type === 'shape' ? 0 : 0.5} max={page.height_mm - el.y} onChange={(v) => set({ h: v }, `size-${el.id}`)} />
          <NumField label="Rotation" suffix="°" value={el.rotation || 0} min={-360} max={360} step={1} onChange={(v) => set({ rotation: v }, `rot-${el.id}`)} />
        </div>
      </div>

      {/* ── style ──────────────────────────────────────────────── */}
      {(el.type === 'text' || el.type === 'table') && <TextStyleEditor el={el} fonts={fonts} onStyle={onStyle} />}
      {el.type === 'table' && <TableStyleEditor el={el} onStyle={onStyle} />}
      {el.type === 'shape' && <ShapeStyleEditor el={el} onStyle={onStyle} />}
      {el.type === 'qrcode' && (
        <div className="panel-section space-y-3">
          <div className="panel-title">Style</div>
          <div className="grid grid-cols-2 gap-2">
            <ColorField label="Colour" value={el.style.color} onChange={(v) => onStyle({ color: v })} />
            <ColorField label="Background" value={el.style.background_color} onChange={(v) => onStyle({ background_color: v })} />
          </div>
          <SelectField label="Error correction" value={el.style.error_correction} onChange={(v) => onStyle({ error_correction: v })} options={[{ value: 'l', label: 'Low (7%)' }, { value: 'm', label: 'Medium (15%)' }, { value: 'q', label: 'Quartile (25%)' }, { value: 'h', label: 'High (30%)' }]} />
        </div>
      )}
    </div>
  )
}

function VariableFieldEditor({ el, elements, set }) {
  const problem = keyProblem(el.key, el, elements)
  return (
    <>
      <TextField
        label="Field key (used in the API)"
        mono
        value={el.key}
        error={problem}
        hint={`Send as "${el.key || 'key'}" in the request`}
        onChange={(v) => set({ key: v.toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 50) }, `key-${el.id}`)}
      />
      {el.type === 'text' && (
        <>
          <SelectField label="Data type" value={el.data_type} onChange={(v) => set({ data_type: v, format: v === 'currency' ? { currency: 'INR' } : {}, ...(v !== 'string' ? { validate_as: 'none' } : {}) })} options={DATA_TYPES} />
          <FormatEditor dataType={el.data_type} format={el.format || {}} onChange={(f) => set({ format: f })} />
          {el.data_type === 'string' && (
            <SelectField
              label="Format check"
              value={el.validate_as || 'none'}
              onChange={(v) => set({ validate_as: v, ...(v === 'epic' ? { max_length: Math.max(el.max_length || 0, 10) } : {}) })}
              options={Object.entries(VALIDATORS).map(([value, v]) => ({ value, label: v.label }))}
            />
          )}
          <div className="grid grid-cols-2 gap-2">
            <TextField label="Default value" value={el.default ?? ''} placeholder="none" onChange={(v) => set({ default: v === '' ? null : v }, `def-${el.id}`)} />
            {el.data_type === 'string' && <NumField label="Max length" value={el.max_length} min={1} max={5000} step={1} onChange={(v) => set({ max_length: v }, `ml-${el.id}`)} />}
          </div>
        </>
      )}
      <Toggle label="Required" hint="The API returns an error when this field is missing" checked={el.required} onChange={(v) => set({ required: v })} />
      {el.type === 'image' && <p className="text-[11px] text-slate-500">Send the image as a base64 data URI (PNG/JPEG/WEBP, max 2 MB).</p>}
    </>
  )
}

function FormatEditor({ dataType, format, onChange, compact }) {
  if (dataType === 'currency' || dataType === 'number') {
    return (
      <div className={`grid gap-2 ${dataType === 'currency' ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {dataType === 'currency' && (
          <SelectField label={compact ? undefined : 'Currency'} value={format.currency || 'INR'} onChange={(v) => onChange({ ...format, currency: v })} options={CURRENCIES} />
        )}
        <NumField label={compact ? undefined : 'Decimals'} value={format.decimals ?? (dataType === 'currency' ? 2 : null)} nullable={dataType === 'number'} min={0} max={6} step={1} onChange={(v) => onChange({ ...format, decimals: v ?? undefined })} />
        <SelectField
          label={compact ? undefined : 'Grouping'}
          value={format.grouping || (format.currency === 'INR' || (dataType === 'currency' && !format.currency) ? 'indian' : 'international')}
          onChange={(v) => onChange({ ...format, grouping: v })}
          options={[{ value: 'indian', label: '1,00,000' }, { value: 'international', label: '100,000' }, { value: 'none', label: '100000' }]}
        />
      </div>
    )
  }
  if (dataType === 'date') {
    const pattern = format.pattern || '%d-%m-%Y'
    const known = DATE_PATTERNS.some((p) => p.value === pattern)
    return (
      <SelectField
        label={compact ? undefined : 'Date format'}
        value={known ? pattern : '__custom'}
        onChange={(v) => onChange({ ...format, pattern: v === '__custom' ? pattern : v })}
        options={[...DATE_PATTERNS, ...(known ? [] : [{ value: '__custom', label: pattern }])]}
      />
    )
  }
  return null
}

function TableEditor({ el, set }) {
  const cols = el.columns
  const setCol = (i, patch, coalesce) => set({ columns: cols.map((c, j) => (j === i ? { ...c, ...patch } : c)) }, coalesce)
  const move = (i, d) => {
    const next = [...cols]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    set({ columns: next })
  }
  const addColumn = () => {
    const used = new Set(cols.map((c) => c.key))
    let n = cols.length + 1
    while (used.has(`col_${n}`)) n++
    set({ columns: [...cols, { key: `col_${n}`, label: `Column ${n}`, width_mm: null, data_type: 'string', align: 'left', max_length: 200, format: {} }] })
  }
  const dupKeys = cols.map((c) => c.key).filter((k, i, a) => a.indexOf(k) !== i)

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <NumField label="Max rows" value={el.max_rows} min={1} max={500} step={1} onChange={(v) => set({ max_rows: v }, `mr-${el.id}`)} />
        <div className="pt-5">
          <Toggle label="Header row" checked={el.show_header !== false} onChange={(v) => set({ show_header: v })} />
        </div>
      </div>
      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className="field-label mb-0">Columns</span>
          <button className="btn btn-ghost px-1.5 py-0.5 text-xs" onClick={addColumn} disabled={cols.length >= 20}><Plus size={13} /> Add</button>
        </div>
        <div className="space-y-2">
          {cols.map((c, i) => (
            <div key={i} className="space-y-1.5 rounded-md border border-slate-200 bg-slate-50 p-2">
              <div className="flex gap-1.5">
                <input className="input text-xs" value={c.label} placeholder="Header" onChange={(e) => setCol(i, { label: e.target.value }, `cl-${el.id}-${i}`)} />
                <input
                  className={`input font-mono text-xs ${!/^[a-z][a-z0-9_]*$/.test(c.key) || dupKeys.includes(c.key) ? 'input-error' : ''}`}
                  value={c.key}
                  placeholder="key"
                  title="Row key in the API"
                  onChange={(e) => setCol(i, { key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') }, `ck-${el.id}-${i}`)}
                />
              </div>
              <div className="flex items-center gap-1.5">
                <select className="input text-xs" value={c.data_type} onChange={(e) => setCol(i, { data_type: e.target.value, align: ['number', 'currency'].includes(e.target.value) ? 'right' : 'left', format: e.target.value === 'currency' ? { currency: 'INR' } : {} })}>
                  {DATA_TYPES.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
                </select>
                <select className="input w-20 text-xs" value={c.align} onChange={(e) => setCol(i, { align: e.target.value })}>
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
                <input type="number" className="input w-20 text-xs" placeholder="auto" title="Width in mm (empty = auto)" value={c.width_mm ?? ''} min={1} onChange={(e) => setCol(i, { width_mm: e.target.value === '' ? null : Number(e.target.value) }, `cw-${el.id}-${i}`)} />
              </div>
              {c.data_type !== 'string' && <FormatEditor compact dataType={c.data_type} format={c.format || {}} onChange={(f) => setCol(i, { format: f })} />}
              <div className="flex justify-end gap-0.5">
                <button className="icon-btn h-6 w-6" disabled={i === 0} onClick={() => move(i, -1)} title="Move left"><ChevronUp size={13} /></button>
                <button className="icon-btn h-6 w-6" disabled={i === cols.length - 1} onClick={() => move(i, 1)} title="Move right"><ChevronDown size={13} /></button>
                <button className="icon-btn h-6 w-6 text-red-600" disabled={cols.length <= 1} onClick={() => set({ columns: cols.filter((_, j) => j !== i) })} title="Remove"><Trash2 size={13} /></button>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">API value: a list of rows, e.g. [{'{'}"{cols[0]?.key}": "..."{'}'}]</p>
      </div>
    </>
  )
}

function TextStyleEditor({ el, fonts, onStyle }) {
  const s = el.style
  const isTable = el.type === 'table'
  return (
    <div className="panel-section space-y-3">
      <div className="panel-title">Text</div>
      <SelectField label="Font" value={s.font_family} onChange={(v) => onStyle({ font_family: v })} options={fonts} />
      <div className="grid grid-cols-2 gap-2">
        <NumField label="Size" suffix="pt" value={s.font_size} min={4} max={isTable ? 72 : 200} onChange={(v) => onStyle({ font_size: v }, 'fs')} />
        <ColorField label="Colour" value={s.color} onChange={(v) => onStyle({ color: v }, 'color')} />
      </div>
      <ToggleButtons
        items={[
          { icon: Bold, title: 'Bold', active: s.bold, onClick: () => onStyle({ bold: !s.bold }) },
          { icon: Italic, title: 'Italic', active: s.italic, onClick: () => onStyle({ italic: !s.italic }) },
          { icon: Underline, title: 'Underline', active: s.underline, onClick: () => onStyle({ underline: !s.underline }) },
          { icon: CaseUpper, title: 'Uppercase', active: s.uppercase, onClick: () => onStyle({ uppercase: !s.uppercase }) },
        ]}
      />
      {!isTable && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Segmented
              label="Align"
              value={s.align}
              onChange={(v) => onStyle({ align: v })}
              options={[
                { value: 'left', icon: AlignLeft, title: 'Left', iconOnly: true },
                { value: 'center', icon: AlignCenter, title: 'Center', iconOnly: true },
                { value: 'right', icon: AlignRight, title: 'Right', iconOnly: true },
                { value: 'justify', icon: AlignJustify, title: 'Justify', iconOnly: true },
              ]}
            />
            <Segmented
              label="Vertical"
              value={s.valign}
              onChange={(v) => onStyle({ valign: v })}
              options={[
                { value: 'top', icon: AlignVerticalJustifyStart, title: 'Top', iconOnly: true },
                { value: 'middle', icon: AlignVerticalJustifyCenter, title: 'Middle', iconOnly: true },
                { value: 'bottom', icon: AlignVerticalJustifyEnd, title: 'Bottom', iconOnly: true },
              ]}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <SelectField
              label="Overflow"
              value={s.overflow}
              onChange={(v) => onStyle({ overflow: v })}
              options={[{ value: 'wrap', label: 'Wrap lines' }, { value: 'shrink', label: 'Shrink to fit' }, { value: 'clip', label: 'Single line, clip' }]}
            />
            {s.overflow === 'shrink' ? (
              <NumField label="Min size" suffix="pt" value={s.min_font_size} min={4} max={200} onChange={(v) => onStyle({ min_font_size: v }, 'mfs')} />
            ) : (
              <NumField label="Line height" value={s.line_height} min={0.8} max={3} step={0.1} onChange={(v) => onStyle({ line_height: v }, 'lh')} />
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <NumField label="Letter spacing" suffix="pt" value={s.letter_spacing} min={-2} max={20} step={0.1} onChange={(v) => onStyle({ letter_spacing: v }, 'ls')} />
            <NumField label="Padding" suffix="mm" value={s.padding_mm} min={0} max={50} onChange={(v) => onStyle({ padding_mm: v }, 'pad')} />
          </div>
          <ColorField label="Background" nullable value={s.background_color} onChange={(v) => onStyle({ background_color: v }, 'bg')} />
          <div className="grid grid-cols-2 gap-2">
            <ColorField label="Border" nullable value={s.border_color} onChange={(v) => onStyle({ border_color: v, ...(v && !s.border_width_mm ? { border_width_mm: 0.3 } : {}) }, 'bc')} />
            <NumField label="Border width" suffix="mm" value={s.border_width_mm} min={0} max={10} step={0.1} onChange={(v) => onStyle({ border_width_mm: v }, 'bw')} />
          </div>
        </>
      )}
    </div>
  )
}

function TableStyleEditor({ el, onStyle }) {
  const s = el.style
  return (
    <div className="panel-section space-y-3">
      <div className="panel-title">Table</div>
      <div className="grid grid-cols-2 gap-2">
        <ColorField label="Header background" value={s.header_background} onChange={(v) => onStyle({ header_background: v }, 'hb')} />
        <ColorField label="Header text" value={s.header_color} onChange={(v) => onStyle({ header_color: v }, 'hc')} />
        <ColorField label="Borders" value={s.border_color} onChange={(v) => onStyle({ border_color: v }, 'tbc')} />
        <NumField label="Border width" suffix="mm" value={s.border_width_mm} min={0} max={5} step={0.1} onChange={(v) => onStyle({ border_width_mm: v }, 'tbw')} />
        <NumField label="Cell padding" suffix="mm" value={s.cell_padding_mm} min={0} max={10} step={0.5} onChange={(v) => onStyle({ cell_padding_mm: v }, 'cp')} />
        <ColorField label="Stripe rows" nullable value={s.stripe_color} onChange={(v) => onStyle({ stripe_color: v }, 'st')} />
      </div>
      <Toggle label="Bold header" checked={s.header_bold} onChange={(v) => onStyle({ header_bold: v })} />
    </div>
  )
}

function ShapeStyleEditor({ el, onStyle }) {
  const s = el.style
  const isLine = el.shape === 'line'
  return (
    <div className="panel-section space-y-3">
      <div className="panel-title">Style</div>
      <div className="grid grid-cols-2 gap-2">
        <ColorField label={isLine ? 'Colour' : 'Border'} value={s.border_color} onChange={(v) => onStyle({ border_color: v }, 'sbc')} />
        <NumField label={isLine ? 'Thickness' : 'Border width'} suffix="mm" value={s.border_width_mm} min={0} max={20} step={0.1} onChange={(v) => onStyle({ border_width_mm: v }, 'sbw')} />
        {!isLine && <ColorField label="Fill" nullable value={s.fill_color} onChange={(v) => onStyle({ fill_color: v }, 'sf')} />}
        {el.shape === 'rect' && <NumField label="Corner radius" suffix="mm" value={s.radius_mm} min={0} max={500} onChange={(v) => onStyle({ radius_mm: v }, 'sr')} />}
      </div>
    </div>
  )
}
