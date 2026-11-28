import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Archive, Copy, FileText, Loader2, MoreVertical, Plus, Search, Trash2 } from 'lucide-react'
import { Api, parseError } from '../api/client'
import { useToast } from '../components/Toast'
import Modal from '../components/Modal'
import { PAGE_SIZES } from '../lib/elements'

const STATUS_STYLES = {
  draft: 'bg-amber-100 text-amber-800',
  published: 'bg-emerald-100 text-emerald-800',
  archived: 'bg-slate-200 text-slate-600',
}

export default function TemplateList() {
  const [templates, setTemplates] = useState(null)
  const [error, setError] = useState(null)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [showNew, setShowNew] = useState(false)
  const toast = useToast()

  const load = useCallback(async () => {
    try {
      const data = await Api.listTemplates({ search: search || undefined, status: status || undefined })
      const list = data?.results ?? data
      if (!Array.isArray(list)) throw new Error('Unexpected response from the API.')
      setTemplates(list)
      setError(null)
    } catch (e) {
      setError(parseError(e).message)
    }
  }, [search, status])

  useEffect(() => {
    const t = setTimeout(load, 200)
    return () => clearTimeout(t)
  }, [load])

  const act = async (fn, okMsg) => {
    try {
      await fn()
      toast(okMsg)
      load()
    } catch (e) {
      toast(parseError(e).message, 'error')
    }
  }

  return (
    <div className="min-h-full">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <FileText size={18} />
            </div>
            <h1 className="text-lg font-semibold">PDF Templates</h1>
          </div>
          <button className="btn btn-primary" onClick={() => setShowNew(true)}>
            <Plus size={16} /> New template
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-6">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <div className="relative w-72">
            <Search size={16} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input pl-8" placeholder="Search templates" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="flex rounded-md border border-slate-300 bg-white p-0.5 text-sm">
            {['', 'draft', 'published', 'archived'].map((s) => (
              <button
                key={s || 'all'}
                className={`rounded px-3 py-1 capitalize ${status === s ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                onClick={() => setStatus(s)}
              >
                {s || 'All'}
              </button>
            ))}
          </div>
        </div>

        {error && <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

        {!templates && !error && (
          <div className="flex justify-center py-20 text-slate-400">
            <Loader2 className="animate-spin" />
          </div>
        )}

        {templates && templates.length === 0 && (
          <div className="rounded-xl border-2 border-dashed border-slate-300 py-16 text-center">
            <FileText className="mx-auto mb-3 text-slate-400" size={36} />
            <p className="mb-4 text-slate-600">{search || status ? 'No templates match.' : 'No templates yet.'}</p>
            {!search && !status && (
              <button className="btn btn-primary" onClick={() => setShowNew(true)}>
                <Plus size={16} /> Create your first template
              </button>
            )}
          </div>
        )}

        {templates && templates.length > 0 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {templates.map((t) => (
              <TemplateCard
                key={t.id}
                t={t}
                onDuplicate={() => act(() => Api.duplicateTemplate(t.id), 'Template duplicated')}
                onArchive={() => act(() => Api.archiveTemplate(t.id), 'Template archived')}
                onDelete={() => {
                  if (confirm(`Delete "${t.name}" permanently? Its generate URL will stop working.`)) {
                    act(() => Api.deleteTemplate(t.id), 'Template deleted')
                  }
                }}
              />
            ))}
          </div>
        )}
      </main>

      {showNew && <NewTemplateModal onClose={() => setShowNew(false)} />}
    </div>
  )
}

function TemplateCard({ t, onDuplicate, onArchive, onDelete }) {
  const [menu, setMenu] = useState(false)
  const w = Number(t.width_mm)
  const h = Number(t.height_mm)
  const thumbH = 120
  const thumbW = (w / h) * thumbH

  return (
    <div className="group relative rounded-xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md">
      <Link to={`/templates/${t.id}`} className="block">
        <div className="flex h-40 items-center justify-center rounded-t-xl bg-slate-50">
          <div className="border border-slate-300 bg-white shadow-sm" style={{ width: Math.min(thumbW, 200), height: thumbH * Math.min(1, 200 / thumbW) }} />
        </div>
        <div className="p-4">
          <div className="mb-1 flex items-center gap-2">
            <h3 className="truncate font-medium">{t.name}</h3>
            <span className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${STATUS_STYLES[t.status]}`}>
              {t.status}
              {t.current_version ? ` · v${t.current_version}` : ''}
            </span>
          </div>
          <p className="truncate font-mono text-xs text-slate-500">{t.slug}</p>
          <p className="mt-2 text-xs text-slate-500">
            {t.page_size} {t.orientation} · {w}×{h} mm · {t.default_format.toUpperCase()}
          </p>
          <p className="text-xs text-slate-400">Updated {new Date(t.updated_at).toLocaleString()}</p>
        </div>
      </Link>
      <div className="absolute right-2 top-2">
        <button className="icon-btn bg-white/80 opacity-0 shadow-sm group-hover:opacity-100" onClick={() => setMenu((m) => !m)}>
          <MoreVertical size={16} />
        </button>
        {menu && (
          <div className="absolute right-0 z-10 mt-1 w-40 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 text-sm shadow-lg" onMouseLeave={() => setMenu(false)}>
            <MenuItem icon={Copy} onClick={() => { setMenu(false); onDuplicate() }}>Duplicate</MenuItem>
            {t.status !== 'archived' && <MenuItem icon={Archive} onClick={() => { setMenu(false); onArchive() }}>Archive</MenuItem>}
            <MenuItem icon={Trash2} danger onClick={() => { setMenu(false); onDelete() }}>Delete</MenuItem>
          </div>
        )}
      </div>
    </div>
  )
}

function MenuItem({ icon: Icon, children, danger, onClick }) {
  return (
    <button onClick={onClick} className={`flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-slate-50 ${danger ? 'text-red-600' : ''}`}>
      <Icon size={14} /> {children}
    </button>
  )
}

function NewTemplateModal({ onClose }) {
  const [name, setName] = useState('')
  const [size, setSize] = useState('A4')
  const [orientation, setOrientation] = useState('portrait')
  const [custom, setCustom] = useState({ width_mm: 100, height_mm: 150 })
  const [format, setFormat] = useState('pdf')
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState({})
  const navigate = useNavigate()
  const toast = useToast()

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    const page = { size, orientation, ...(size === 'CUSTOM' ? custom : {}) }
    try {
      const t = await Api.createTemplate({ name: name.trim(), default_format: format, layout: { page, elements: [] } })
      navigate(`/templates/${t.id}`)
    } catch (err) {
      const { message, fieldErrors } = parseError(err)
      setErrors(fieldErrors)
      toast(message, 'error')
      setSaving(false)
    }
  }

  const flatErrors = Object.entries(errors).flatMap(([k, v]) =>
    typeof v === 'object' && !Array.isArray(v) ? Object.entries(v).map(([k2, v2]) => `${k2}: ${v2}`) : [`${k}: ${v}`],
  )

  return (
    <Modal
      title="New template"
      size="sm"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" form="new-template" disabled={!name.trim() || saving}>
            {saving && <Loader2 size={14} className="animate-spin" />} Create
          </button>
        </>
      }
    >
      <form id="new-template" onSubmit={submit} className="space-y-4 p-5">
        <div>
          <label className="field-label">Name</label>
          <input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Tax invoice" maxLength={150} />
        </div>
        <div>
          <label className="field-label">Page size</label>
          <div className="grid grid-cols-4 gap-2">
            {[...Object.keys(PAGE_SIZES), 'CUSTOM'].map((s) => (
              <button
                type="button"
                key={s}
                onClick={() => setSize(s)}
                className={`rounded-md border px-2 py-2 text-xs font-medium ${size === s ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-300 hover:bg-slate-50'}`}
              >
                {s === 'CUSTOM' ? 'Custom' : s[0] + s.slice(1).toLowerCase()}
                {PAGE_SIZES[s] && <span className="block text-[10px] font-normal text-slate-500">{PAGE_SIZES[s][0]}×{PAGE_SIZES[s][1]}</span>}
              </button>
            ))}
          </div>
        </div>
        {size === 'CUSTOM' && (
          <div className="grid grid-cols-2 gap-3">
            {['width_mm', 'height_mm'].map((k) => (
              <div key={k}>
                <label className="field-label">{k === 'width_mm' ? 'Width (mm)' : 'Height (mm)'}</label>
                <input type="number" min={20} max={1200} className="input" value={custom[k]} onChange={(e) => setCustom((c) => ({ ...c, [k]: Number(e.target.value) }))} />
              </div>
            ))}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">Orientation</label>
            <select className="input" value={orientation} onChange={(e) => setOrientation(e.target.value)}>
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
            </select>
          </div>
          <div>
            <label className="field-label">Default output</label>
            <select className="input" value={format} onChange={(e) => setFormat(e.target.value)}>
              <option value="pdf">PDF</option>
              <option value="png">PNG image</option>
              <option value="jpg">JPG image</option>
            </select>
          </div>
        </div>
        {flatErrors.length > 0 && (
          <ul className="rounded-md bg-red-50 p-3 text-xs text-red-700">
            {flatErrors.map((m) => <li key={m}>{m}</li>)}
          </ul>
        )}
      </form>
    </Modal>
  )
}
