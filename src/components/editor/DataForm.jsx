import { Plus, Trash2, X } from 'lucide-react'
import { VALIDATORS, variableFields } from '../../lib/elements'

/** Drop empty values so the backend uses defaults / samples for them. */
export function cleanData(values) {
  const out = {}
  for (const [k, v] of Object.entries(values)) {
    if (v === '' || v === null || v === undefined) continue
    if (Array.isArray(v)) {
      const rows = v.filter((r) => Object.values(r).some((c) => c !== '' && c !== null && c !== undefined))
      if (rows.length) out[k] = rows
      continue
    }
    out[k] = v
  }
  return out
}

const typeLabel = (f) => (f.type === 'table' ? 'list' : f.type === 'image' ? 'image' : f.type === 'qrcode' ? 'qr text' : f.data_type)

export default function DataForm({ layout, values, onChange, emptyHint = 'sample value', errors = {} }) {
  const fields = variableFields(layout)
  const set = (k, v) => onChange({ ...values, [k]: v })

  if (fields.length === 0) {
    return <p className="text-sm text-slate-500">This template has no variable fields.</p>
  }

  return (
    <div className="space-y-3">
      {fields.map((f) => {
        const err = Object.entries(errors).filter(([k]) => k === f.key || k.startsWith(`${f.key}.`)).flatMap(([k, m]) => (k === f.key ? m : m.map((x) => `${k}: ${x}`)))
        return (
          <div key={f.id}>
            <label className="field-label flex items-center gap-1.5 normal-case tracking-normal">
              <code className="text-[12px] text-slate-700">{f.key}</code>
              <span className="text-slate-400">{typeLabel(f)}</span>
              {f.required && <span className="text-red-500">*</span>}
            </label>
            <FieldInput f={f} value={values[f.key]} onChange={(v) => set(f.key, v)} placeholder={f.default != null && f.default !== '' ? `default: ${f.default}` : VALIDATORS[f.validate_as]?.sample ? `e.g. ${VALIDATORS[f.validate_as].sample}` : emptyHint} />
            {err.length === 0 && VALIDATORS[f.validate_as]?.regex && values[f.key] && !VALIDATORS[f.validate_as].regex.test(String(values[f.key]).trim()) && (
              <p className="mt-1 text-[11px] text-amber-700">Expected format: {VALIDATORS[f.validate_as].label}</p>
            )}
            {err.length > 0 && <p className="mt-1 text-[11px] text-red-600">{err.join(' ')}</p>}
          </div>
        )
      })}
    </div>
  )
}

function FieldInput({ f, value, onChange, placeholder }) {
  if (f.type === 'image') {
    const pick = (file) => {
      if (!file) return
      const reader = new FileReader()
      reader.onload = () => onChange(reader.result)
      reader.readAsDataURL(file)
    }
    return value ? (
      <div className="flex items-center gap-2">
        <img src={value} alt="" className="checker h-12 w-20 rounded border border-slate-200 object-contain" />
        <button className="icon-btn" onClick={() => onChange('')} title="Remove"><X size={15} /></button>
      </div>
    ) : (
      <input type="file" accept="image/png,image/jpeg,image/webp" className="block w-full text-xs file:mr-2 file:rounded file:border-0 file:bg-slate-200 file:px-2 file:py-1" onChange={(e) => pick(e.target.files[0])} />
    )
  }

  if (f.type === 'table') {
    const rows = Array.isArray(value) ? value : []
    const blank = () => Object.fromEntries(f.columns.map((c) => [c.key, '']))
    const setCell = (i, k, v) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)))
    return (
      <div className="overflow-x-auto rounded-md border border-slate-200">
        <table className="w-full text-xs">
          <thead className="bg-slate-50">
            <tr>
              {f.columns.map((c) => <th key={c.key} className="px-1.5 py-1 text-left font-medium text-slate-600">{c.label} <span className="font-mono font-normal text-slate-400">{c.key}</span></th>)}
              <th className="w-7" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-slate-100">
                {f.columns.map((c) => (
                  <td key={c.key} className="p-0.5">
                    <input className="input px-1.5 py-1 text-xs" type={c.data_type === 'date' ? 'date' : 'text'} value={r[c.key] ?? ''} onChange={(e) => setCell(i, c.key, e.target.value)} />
                  </td>
                ))}
                <td><button className="icon-btn h-6 w-6" onClick={() => onChange(rows.filter((_, j) => j !== i))}><Trash2 size={12} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <button className="btn btn-ghost w-full rounded-none border-t border-slate-100 py-1 text-xs" disabled={rows.length >= f.max_rows} onClick={() => onChange([...rows, blank()])}>
          <Plus size={13} /> Add row {rows.length === 0 && <span className="text-slate-400">(empty = sample rows)</span>}
        </button>
      </div>
    )
  }

  if (f.type === 'text' && f.data_type === 'date') {
    return <input type="date" className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
  }

  const numeric = f.type === 'text' && ['number', 'currency'].includes(f.data_type)
  return (
    <input
      className="input"
      inputMode={numeric ? 'decimal' : undefined}
      value={value ?? ''}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}
