import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, Braces, Circle, Code2, Eye, Grid3x3, Image as ImageIcon, Images, Loader2, Magnet, Maximize,
  Minus, Redo2, Rocket, Save, Square, Table2, Type, Undo2, ZoomIn, ZoomOut, QrCode, AlertTriangle,
} from 'lucide-react'
import { Api, parseError } from '../api/client'
import { useToast } from '../components/Toast'
import useHistory from '../hooks/useHistory'
import Canvas from '../components/editor/Canvas'
import PropertiesPanel from '../components/editor/PropertiesPanel'
import PagePanel from '../components/editor/PagePanel'
import AssetLibrary from '../components/editor/AssetLibrary'
import PreviewModal from '../components/editor/PreviewModal'
import ApiModal from '../components/editor/ApiModal'
import { PX_PER_MM, createElement, elementLabel, groupLayoutErrors, round, uniqueKey } from '../lib/elements'

const TOOLS = [
  { kind: 'text', label: 'Text', icon: Type, hint: 'Permanent text' },
  { kind: 'variable_text', label: 'Variable field', icon: Braces, hint: 'Filled from the API' },
  { kind: 'image', label: 'Image', icon: ImageIcon, hint: 'Logo, stamp, photo' },
  { kind: 'table', label: 'Table', icon: Table2, hint: 'Rows from the API' },
  { kind: 'rect', label: 'Rectangle', icon: Square },
  { kind: 'ellipse', label: 'Ellipse', icon: Circle },
  { kind: 'line', label: 'Line', icon: Minus },
  { kind: 'qrcode', label: 'QR code', icon: QrCode },
]
const TYPE_ICONS = { text: Type, image: ImageIcon, table: Table2, qrcode: QrCode, shape: Square }
const STATUS_STYLES = {
  draft: 'bg-amber-100 text-amber-800',
  published: 'bg-emerald-100 text-emerald-800',
  archived: 'bg-slate-200 text-slate-600',
}
const metaOf = (t) => ({
  name: t.name,
  slug: t.slug,
  description: t.description || '',
  default_format: t.default_format,
  link_field: t.link_field || '',
})
const isTyping = (el) => el && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable)

export default function Editor() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()

  const [template, setTemplate] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [meta, setMeta] = useState(null)
  const history = useHistory(null)
  const layout = history.value
  const [saved, setSaved] = useState('')
  const [fonts, setFonts] = useState(['Noto Sans'])
  const [assets, setAssets] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [zoom, setZoom] = useState(1)
  const [snap, setSnap] = useState(true)
  const [grid, setGrid] = useState(1)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [assetPicker, setAssetPicker] = useState(null) // {onSelect} | {manage: true}
  const [showPreview, setShowPreview] = useState(false)
  const [showApi, setShowApi] = useState(false)
  const [previewValues, setPreviewValues] = useState({})
  const canvasArea = useRef(null)

  // ── load ──────────────────────────────────────────────────────────────
  useEffect(() => {
    let alive = true
    Promise.all([Api.getTemplate(id), Api.fonts().catch(() => null), Api.listAssets().catch(() => ({ results: [] }))])
      .then(([t, f, a]) => {
        if (!alive) return
        setTemplate(t)
        setMeta(metaOf(t))
        history.reset(t.layout)
        setSaved(JSON.stringify({ meta: metaOf(t), layout: t.layout }))
        if (f) setFonts(f.fonts)
        setAssets(Array.isArray(a?.results ?? a) ? (a?.results ?? a) : [])
      })
      .catch((e) => alive && setLoadError(parseError(e).message))
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const fitZoom = useCallback(() => {
    const box = canvasArea.current
    if (!box || !layout) return
    const z = Math.min((box.clientWidth - 80) / (layout.page.width_mm * PX_PER_MM), (box.clientHeight - 80) / (layout.page.height_mm * PX_PER_MM))
    setZoom(Math.max(0.2, Math.min(2.5, Math.floor(z * 20) / 20)))
  }, [layout])

  const loaded = !!layout
  useEffect(() => { if (loaded) fitZoom() }, [loaded]) // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = loaded && meta && JSON.stringify({ meta, layout }) !== saved
  useEffect(() => {
    const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const assetsById = useMemo(() => Object.fromEntries(assets.map((a) => [a.id, a])), [assets])

  // ── layout mutations ─────────────────────────────────────────────────
  const setLayout = history.set
  const updateElement = useCallback((elId, patch, coalesce) => {
    setLayout((l) => ({ ...l, elements: l.elements.map((e) => (e.id === elId ? { ...e, ...patch } : e)) }), { coalesce })
  }, [setLayout])

  const updateStyle = useCallback((elId, patch, key) => {
    setLayout(
      (l) => ({ ...l, elements: l.elements.map((e) => (e.id === elId ? { ...e, style: { ...e.style, ...patch } } : e)) }),
      { coalesce: key ? `style-${elId}-${key}` : null },
    )
  }, [setLayout])

  /** Box for an image keeping the asset's aspect ratio and staying on the page. */
  const boxForAsset = (el, asset) => {
    const { width_mm: pw, height_mm: ph } = layout.page
    const ratio = asset.height_px / asset.width_px || 1
    let w = Math.min(el.w, pw)
    let h = w * ratio
    if (h > ph) { h = ph; w = h / ratio }
    return { w: round(w), h: round(h), x: round(Math.min(el.x, pw - w)), y: round(Math.min(el.y, ph - h)) }
  }

  const addElement = (kind, asset = null) => {
    const el = createElement(kind, layout.page, layout.elements, fonts[0])
    if (asset) Object.assign(el, { asset_id: asset.id }, boxForAsset(el, asset))
    history.set((l) => ({ ...l, elements: [...l.elements, el] }))
    setSelectedId(el.id)
    if (kind === 'image' && !asset) {
      setAssetPicker({ onSelect: (a) => updateElement(el.id, { asset_id: a.id, ...boxForAsset(el, a) }) })
    }
  }

  const deleteElement = useCallback((elId) => {
    setLayout((l) => ({ ...l, elements: l.elements.filter((e) => e.id !== elId) }))
    setSelectedId(null)
  }, [setLayout])

  const duplicateElement = useCallback((elId) => {
    const src = layout.elements.find((e) => e.id === elId)
    if (!src) return
    const { width_mm: pw, height_mm: ph } = layout.page
    const copy = structuredClone(src)
    copy.id = `${src.type}_${Math.random().toString(36).slice(2, 7)}`
    copy.x = round(Math.min(src.x + 5, pw - src.w))
    copy.y = round(Math.min(src.y + 5, ph - src.h))
    copy.z = layout.elements.reduce((m, e) => Math.max(m, e.z || 0), 0) + 1
    if (copy.key) copy.key = uniqueKey(src.key, layout.elements)
    history.set((l) => ({ ...l, elements: [...l.elements, copy] }))
    setSelectedId(copy.id)
  }, [layout, setLayout])

  const reorder = (elId, dir) => {
    history.set((l) => {
      const sorted = [...l.elements].sort((a, b) => (a.z || 0) - (b.z || 0))
      const i = sorted.findIndex((e) => e.id === elId)
      const [el] = sorted.splice(i, 1)
      const to = { front: sorted.length, back: 0, up: Math.min(i + 1, sorted.length), down: Math.max(i - 1, 0) }[dir]
      sorted.splice(to, 0, el)
      const zById = Object.fromEntries(sorted.map((e, idx) => [e.id, idx + 1]))
      return { ...l, elements: l.elements.map((e) => ({ ...e, z: zById[e.id] })) }
    })
  }

  const fitElementsInside = () => {
    history.set((l) => {
      const { width_mm: pw, height_mm: ph } = l.page
      return {
        ...l,
        elements: l.elements.map((e) => {
          const w = Math.min(e.w, pw)
          const h = Math.min(e.h, ph)
          return { ...e, w, h, x: round(Math.min(e.x, pw - w)), y: round(Math.min(e.y, ph - h)) }
        }),
      }
    })
  }

  // ── save / publish ───────────────────────────────────────────────────
  const save = useCallback(async () => {
    if (!layout || saving) return false
    setSaving(true)
    try {
      const t = await Api.updateTemplate(id, { ...meta, layout })
      setTemplate(t)
      history.replace(t.layout)
      setMeta(metaOf(t))
      setSaved(JSON.stringify({ meta: metaOf(t), layout: t.layout }))
      setErrors({})
      return true
    } catch (e) {
      const { message, fieldErrors } = parseError(e)
      setErrors(fieldErrors)
      toast(message, 'error')
      return false
    } finally {
      setSaving(false)
    }
  }, [id, meta, layout, saving, history, toast])

  const publish = async () => {
    setPublishing(true)
    try {
      if (dirty && !(await save())) return
      const r = await Api.publishTemplate(id)
      setTemplate(await Api.getTemplate(id))
      toast(`Published version ${r.version}`)
    } catch (e) {
      const { message, fieldErrors } = parseError(e)
      setErrors(fieldErrors)
      toast(message, 'error')
    } finally {
      setPublishing(false)
    }
  }

  // ── keyboard ─────────────────────────────────────────────────────────
  useEffect(() => {
    const onKey = (e) => {
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault()
        save().then((ok) => ok && toast('Saved'))
        return
      }
      if (isTyping(document.activeElement) || assetPicker || showPreview || showApi) return
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        e.shiftKey ? history.redo() : history.undo()
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        history.redo()
      } else if (!selectedId) {
        return
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        deleteElement(selectedId)
      } else if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault()
        duplicateElement(selectedId)
      } else if (e.key === 'Escape') {
        setSelectedId(null)
      } else if (e.key.startsWith('Arrow')) {
        e.preventDefault()
        const el = layout.elements.find((x) => x.id === selectedId)
        if (!el) return
        const step = e.shiftKey ? 10 : 1
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0
        updateElement(selectedId, {
          x: round(Math.min(Math.max(0, el.x + dx), layout.page.width_mm - el.w)),
          y: round(Math.min(Math.max(0, el.y + dy), layout.page.height_mm - el.h)),
        }, `nudge-${selectedId}`)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [save, history, selectedId, layout, deleteElement, duplicateElement, updateElement, assetPicker, showPreview, showApi, toast])

  // ── errors → elements ────────────────────────────────────────────────
  const grouped = useMemo(() => groupLayoutErrors(errors.layout, layout?.elements || []), [errors, layout])
  const errorIds = useMemo(() => {
    const ids = new Set(Object.keys(grouped.byElement))
    if (layout) {
      for (const e of layout.elements) {
        if (e.x + e.w > layout.page.width_mm + 0.01 || e.y + e.h > layout.page.height_mm + 0.01) ids.add(e.id)
        if (e.mode === 'variable' && e.key && layout.elements.some((o) => o.id !== e.id && o.key === e.key)) ids.add(e.id)
      }
    }
    return ids
  }, [grouped, layout])

  if (loadError) {
    return (
      <div className="p-10 text-center">
        <p className="mb-4 text-red-600">{loadError}</p>
        <Link to="/" className="btn btn-secondary">Back to templates</Link>
      </div>
    )
  }
  if (!layout || !meta || !template) {
    return <div className="flex h-full items-center justify-center text-slate-400"><Loader2 className="animate-spin" /></div>
  }

  const selected = layout.elements.find((e) => e.id === selectedId)
  const layers = [...layout.elements].sort((a, b) => (b.z || 0) - (a.z || 0))
  const hasUnpublishedChanges = dirty || template.has_unpublished_changes

  return (
    <div className="flex h-full flex-col">
      {/* ── top bar ─────────────────────────────────────────────── */}
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-slate-200 bg-white px-3">
        <button
          className="icon-btn"
          title="All templates"
          onClick={() => (!dirty || confirm('You have unsaved changes. Leave anyway?')) && navigate('/')}
        >
          <ArrowLeft size={18} />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate font-semibold">{meta.name || 'Untitled'}</h1>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${STATUS_STYLES[template.status]}`}>
              {template.status}{template.current_version ? ` · v${template.current_version}` : ''}
            </span>
          </div>
          <p className="text-[11px] text-slate-500">
            {saving ? 'Saving…' : dirty ? 'Unsaved changes' : 'All changes saved'}
            {!dirty && template.status === 'published' && template.has_unpublished_changes && ' · not published yet'}
          </p>
        </div>

        <div className="mx-auto flex items-center gap-1">
          <button className="icon-btn" title="Undo (Ctrl+Z)" disabled={!history.canUndo} onClick={history.undo}><Undo2 size={17} /></button>
          <button className="icon-btn" title="Redo (Ctrl+Shift+Z)" disabled={!history.canRedo} onClick={history.redo}><Redo2 size={17} /></button>
          <div className="mx-2 h-6 w-px bg-slate-200" />
          <button className="icon-btn" title="Zoom out" onClick={() => setZoom((z) => Math.max(0.2, round(z - 0.1)))}><ZoomOut size={17} /></button>
          <button className="w-12 text-center text-xs tabular-nums text-slate-600 hover:text-indigo-600" title="Fit to screen" onClick={fitZoom}>{Math.round(zoom * 100)}%</button>
          <button className="icon-btn" title="Zoom in" onClick={() => setZoom((z) => Math.min(4, round(z + 0.1)))}><ZoomIn size={17} /></button>
          <button className="icon-btn" title="Fit to screen" onClick={fitZoom}><Maximize size={16} /></button>
          <div className="mx-2 h-6 w-px bg-slate-200" />
          <button className={`icon-btn ${snap ? 'icon-btn-active' : ''}`} title="Snap to grid & guides (hold Alt to bypass)" onClick={() => setSnap((s) => !s)}><Magnet size={16} /></button>
          <select className="h-8 rounded-md border border-slate-300 bg-white px-1 text-xs" value={grid} title="Grid size" onChange={(e) => setGrid(Number(e.target.value))} disabled={!snap}>
            {[0.5, 1, 2, 5, 10].map((g) => <option key={g} value={g}>{g} mm</option>)}
          </select>
          <Grid3x3 size={15} className="text-slate-400" />
        </div>

        <button className="btn btn-ghost" onClick={() => setAssetPicker({ manage: true })}><Images size={16} /> Images</button>
        <button className="btn btn-ghost" onClick={() => setShowApi(true)}><Code2 size={16} /> API</button>
        <button className="btn btn-secondary" onClick={() => setShowPreview(true)}><Eye size={16} /> Preview</button>
        <button className="btn btn-secondary" onClick={() => save().then((ok) => ok && toast('Saved'))} disabled={saving || !dirty}>
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save
        </button>
        <button className="btn btn-primary" onClick={publish} disabled={publishing || (!hasUnpublishedChanges && template.status === 'published')}>
          {publishing ? <Loader2 size={16} className="animate-spin" /> : <Rocket size={16} />} Publish
        </button>
      </header>

      {grouped.other.length > 0 && (
        <div className="flex items-center gap-2 border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          <AlertTriangle size={15} />
          {grouped.other.map((e) => `${e.path}: ${e.messages.join(' ')}`).join(' · ')}
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {/* ── left: tools + layers ─────────────────────────────── */}
        <aside className="flex w-56 shrink-0 flex-col border-r border-slate-200 bg-white">
          <div className="panel-section">
            <div className="panel-title">Add</div>
            <div className="grid grid-cols-2 gap-1.5">
              {TOOLS.map(({ kind, label, icon: Icon, hint }) => (
                <button
                  key={kind}
                  title={hint || label}
                  onClick={() => addElement(kind)}
                  className={`flex flex-col items-center gap-1 rounded-md border px-1 py-2 text-[11px] font-medium transition hover:border-indigo-400 hover:bg-indigo-50 ${
                    kind === 'variable_text' ? 'border-indigo-200 bg-indigo-50/60 text-indigo-700' : 'border-slate-200 text-slate-700'
                  }`}
                >
                  <Icon size={17} />
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 py-3">
            <div className="panel-title px-2">Layers</div>
            {layers.length === 0 && <p className="px-2 text-xs text-slate-400">Nothing on the page yet.</p>}
            {layers.map((el) => {
              const Icon = TYPE_ICONS[el.type]
              return (
                <button
                  key={el.id}
                  onClick={() => setSelectedId(el.id)}
                  className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs ${
                    el.id === selectedId ? 'bg-indigo-100 text-indigo-800' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon size={13} className="shrink-0 text-slate-500" />
                  <span className={`truncate ${el.mode === 'variable' ? 'font-mono text-indigo-700' : ''}`}>{elementLabel(el)}</span>
                  {errorIds.has(el.id) && <AlertTriangle size={12} className="ml-auto shrink-0 text-red-500" />}
                </button>
              )
            })}
          </div>
        </aside>

        {/* ── canvas ───────────────────────────────────────────── */}
        <main ref={canvasArea} className="min-w-0 flex-1 overflow-auto bg-slate-200/70">
          <Canvas
            layout={layout}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onMove={updateElement}
            zoom={zoom}
            grid={grid}
            snap={snap}
            assetsById={assetsById}
            errorIds={errorIds}
          />
        </main>

        {/* ── right: properties ────────────────────────────────── */}
        <aside className="w-80 shrink-0 overflow-y-auto border-l border-slate-200 bg-white">
          {selected ? (
            <PropertiesPanel
              key={selected.id}
              el={selected}
              elements={layout.elements}
              page={layout.page}
              fonts={fonts}
              assetsById={assetsById}
              errors={grouped.byElement[selected.id]}
              onChange={(patch, coalesce) => updateElement(selected.id, patch, coalesce)}
              onStyle={(patch, key) => updateStyle(selected.id, patch, key)}
              onDelete={() => deleteElement(selected.id)}
              onDuplicate={() => duplicateElement(selected.id)}
              onZ={(dir) => reorder(selected.id, dir)}
              onPickAsset={(onSelect) => setAssetPicker({ onSelect })}
            />
          ) : (
            <PagePanel
              meta={meta}
              onMeta={(patch) => setMeta((m) => ({ ...m, ...patch }))}
              layout={layout}
              onPage={(page) => history.set((l) => ({ ...l, page }), { coalesce: 'page' })}
              onFitElements={fitElementsInside}
              assetsById={assetsById}
              onPickAsset={(onSelect) => setAssetPicker({ onSelect })}
              errors={{ ...errors, page: grouped.page }}
            />
          )}
        </aside>
      </div>

      {assetPicker && (
        <AssetLibrary
          assets={assets}
          onAssetsChange={setAssets}
          onSelect={(a) => {
            // picker opened for an element → set its image; opened from the toolbar → add a new image
            if (assetPicker.onSelect) assetPicker.onSelect(a)
            else addElement('image', a)
            setAssetPicker(null)
          }}
          onClose={() => setAssetPicker(null)}
        />
      )}
      {showPreview && (
        <PreviewModal
          templateId={id}
          layout={layout}
          defaultFormat={meta.default_format}
          values={previewValues}
          onValues={setPreviewValues}
          onClose={() => setShowPreview(false)}
        />
      )}
      {showApi && (
        <ApiModal
          template={{ ...template, slug: template.slug }}
          hasUnpublishedChanges={hasUnpublishedChanges}
          onPublish={publish}
          onClose={() => setShowApi(false)}
        />
      )}
    </div>
  )
}
