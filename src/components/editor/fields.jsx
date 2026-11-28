import { useEffect, useState } from 'react'
import { X } from 'lucide-react'

export function Field({ label, children, error, hint, className = '' }) {
  return (
    <div className={className}>
      {label && <label className="field-label">{label}</label>}
      {children}
      {hint && !error && <p className="mt-1 text-[11px] text-slate-400">{hint}</p>}
      {error && <p className="mt-1 text-[11px] text-red-600">{error}</p>}
    </div>
  )
}

/** Number input that lets you type freely and commits valid numbers. */
export function NumField({ label, value, onChange, min, max, step = 0.5, suffix, nullable = false, error, hint, className }) {
  const [text, setText] = useState(value ?? '')
  useEffect(() => setText(value ?? ''), [value])

  const commit = (raw) => {
    setText(raw)
    if (raw === '' && nullable) return onChange(null)
    const n = Number(raw)
    if (raw === '' || Number.isNaN(n)) return
    if (min !== undefined && n < min) return
    if (max !== undefined && n > max) return
    onChange(n)
  }
  const invalid = text !== '' && (Number.isNaN(Number(text)) || (min !== undefined && Number(text) < min) || (max !== undefined && Number(text) > max))

  return (
    <Field label={label} error={error || (invalid ? `${min ?? ''}–${max ?? ''}` : null)} hint={hint} className={className}>
      <div className="relative">
        <input
          type="number"
          className={`input ${suffix ? 'pr-8' : ''} ${invalid || error ? 'input-error' : ''}`}
          value={text}
          step={step}
          min={min}
          max={max}
          placeholder={nullable ? 'auto' : undefined}
          onChange={(e) => commit(e.target.value)}
          onBlur={() => setText(value ?? '')}
        />
        {suffix && <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-slate-400">{suffix}</span>}
      </div>
    </Field>
  )
}

export function TextField({ label, value, onChange, error, hint, mono, className, ...rest }) {
  return (
    <Field label={label} error={error} hint={hint} className={className}>
      <input className={`input ${mono ? 'font-mono' : ''} ${error ? 'input-error' : ''}`} value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest} />
    </Field>
  )
}

export function SelectField({ label, value, onChange, options, error, className }) {
  return (
    <Field label={label} error={error} className={className}>
      <select className={`input ${error ? 'input-error' : ''}`} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => {
          const opt = typeof o === 'string' ? { value: o, label: o } : o
          return (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          )
        })}
      </select>
    </Field>
  )
}

const HEX = /^#[0-9a-fA-F]{6}$/

export function ColorField({ label, value, onChange, nullable = false, error, className }) {
  const [text, setText] = useState(value || '')
  useEffect(() => setText(value || ''), [value])
  return (
    <Field label={label} error={error} className={className}>
      <div className="flex items-center gap-1.5">
        <label className={`relative h-8 w-8 shrink-0 cursor-pointer overflow-hidden rounded-md border border-slate-300 ${value ? '' : 'checker'}`}>
          {value && <span className="absolute inset-0" style={{ backgroundColor: value }} />}
          <input type="color" className="absolute inset-0 cursor-pointer opacity-0" value={value || '#ffffff'} onChange={(e) => onChange(e.target.value)} />
        </label>
        <input
          className={`input font-mono text-xs ${text && !HEX.test(text) ? 'input-error' : ''}`}
          value={text}
          placeholder={nullable ? 'none' : '#000000'}
          onChange={(e) => {
            setText(e.target.value)
            if (HEX.test(e.target.value)) onChange(e.target.value.toLowerCase())
            else if (!e.target.value && nullable) onChange(null)
          }}
          onBlur={() => setText(value || '')}
        />
        {nullable && value && (
          <button className="icon-btn h-7 w-7 shrink-0" onClick={() => onChange(null)} title="Clear">
            <X size={14} />
          </button>
        )}
      </div>
    </Field>
  )
}

export function Toggle({ label, checked, onChange, hint }) {
  return (
    <label className="flex cursor-pointer items-start gap-2 text-sm">
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input type="checkbox" className="peer sr-only" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-4 w-7 rounded-full bg-slate-300 transition peer-checked:bg-indigo-600" />
        <span className="absolute left-0.5 top-0.5 h-3 w-3 rounded-full bg-white transition peer-checked:translate-x-3" />
      </span>
      <span>
        {label}
        {hint && <span className="block text-[11px] text-slate-400">{hint}</span>}
      </span>
    </label>
  )
}

/** Row of icon/text buttons where one is active. */
export function Segmented({ value, onChange, options, label, className }) {
  return (
    <Field label={label} className={className}>
      <div className="flex rounded-md border border-slate-300 bg-white p-0.5">
        {options.map((o) => {
          const Icon = o.icon
          return (
            <button
              key={o.value}
              title={o.title || o.label}
              onClick={() => onChange(o.value)}
              className={`flex flex-1 items-center justify-center gap-1 rounded px-1.5 py-1 text-xs ${
                value === o.value ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {Icon && <Icon size={14} />}
              {o.label && !o.iconOnly && <span>{o.label}</span>}
            </button>
          )
        })}
      </div>
    </Field>
  )
}

/** Toggle buttons for bold/italic/... */
export function ToggleButtons({ items }) {
  return (
    <div className="flex gap-1">
      {items.map(({ icon: Icon, title, active, onClick }) => (
        <button key={title} title={title} onClick={onClick} className={`icon-btn border border-slate-300 ${active ? 'icon-btn-active border-indigo-300' : 'bg-white'}`}>
          <Icon size={15} />
        </button>
      ))}
    </div>
  )
}
