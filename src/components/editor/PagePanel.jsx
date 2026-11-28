import { AlertTriangle, ImagePlus, X } from 'lucide-react'
import { ColorField, Field, NumField, SelectField, TextField } from './fields'
import { PAGE_SIZES, pageDimensions, variableFields } from '../../lib/elements'

export default function PagePanel({ meta, onMeta, layout, onPage, onFitElements, assetsById, onPickAsset, errors }) {
  const page = layout.page
  const outside = layout.elements.filter((e) => e.x + e.w > page.width_mm + 0.01 || e.y + e.h > page.height_mm + 0.01)
  const fields = variableFields(layout)

  const setPage = (patch) => {
    const next = { ...page, ...patch }
    const [w, h] = pageDimensions(next)
    onPage({ ...next, width_mm: w, height_mm: h })
  }

  return (
    <div className="text-sm">
      <div className="panel-section space-y-3">
        <div className="panel-title">Template</div>
        <TextField label="Name" value={meta.name} maxLength={150} onChange={(v) => onMeta({ name: v })} error={errors.name?.join(' ')} />
        <TextField
          label="Slug (used in the generate URL)"
          mono
          value={meta.slug}
          maxLength={150}
          error={errors.slug?.join(' ')}
          hint={`/api/v1/generate/${meta.slug || '…'}/`}
          onChange={(v) => onMeta({ slug: v.toLowerCase().replace(/[^a-z0-9_-]/g, '-') })}
        />
        <Field label="Description">
          <textarea className="input min-h-14 resize-y" value={meta.description} onChange={(e) => onMeta({ description: e.target.value })} />
        </Field>
        <SelectField
          label="Default output format"
          value={meta.default_format}
          onChange={(v) => onMeta({ default_format: v })}
          options={[{ value: 'pdf', label: 'PDF' }, { value: 'png', label: 'PNG image' }, { value: 'jpg', label: 'JPG image' }]}
        />
        <SelectField
          label="Download link"
          value={meta.link_field}
          error={errors.link_field?.join(' ')}
          onChange={(v) => onMeta({ link_field: v })}
          options={[
            { value: '', label: 'Random secure link (default)' },
            ...fields
              .filter((f) => f.type === 'text' || f.type === 'qrcode')
              .map((f) => ({ value: f.key, label: `Use field: ${f.key}` })),
          ]}
        />
        {meta.link_field && (
          <p className="-mt-1 rounded-md bg-amber-50 p-2 text-[11px] leading-relaxed text-amber-800">
            Link will be <code>/d/&lt;{meta.link_field}&gt;</code>, e.g. <code>/d/ABC1234567</code>. The field becomes
            required. Anyone who knows the value can download the file until it expires, and generating the
            same value again replaces the old file.
          </p>
        )}
      </div>

      <div className="panel-section space-y-3">
        <div className="panel-title">Page</div>
        <div className="grid grid-cols-2 gap-2">
          <SelectField
            label="Size"
            value={page.size}
            onChange={(v) => setPage(v === 'CUSTOM' ? { size: v, width_mm: Math.min(page.width_mm, page.height_mm), height_mm: Math.max(page.width_mm, page.height_mm) } : { size: v })}
            options={[...Object.keys(PAGE_SIZES).map((k) => ({ value: k, label: `${k} (${PAGE_SIZES[k][0]}×${PAGE_SIZES[k][1]})` })), { value: 'CUSTOM', label: 'Custom' }]}
          />
          <SelectField label="Orientation" value={page.orientation} onChange={(v) => setPage({ orientation: v })} options={[{ value: 'portrait', label: 'Portrait' }, { value: 'landscape', label: 'Landscape' }]} />
        </div>
        {page.size === 'CUSTOM' && (
          <div className="grid grid-cols-2 gap-2">
            <NumField label="Short side" suffix="mm" value={Math.min(page.width_mm, page.height_mm)} min={20} max={1200} step={1}
              onChange={(v) => setPage({ width_mm: v, height_mm: Math.max(page.width_mm, page.height_mm) })} />
            <NumField label="Long side" suffix="mm" value={Math.max(page.width_mm, page.height_mm)} min={20} max={1200} step={1}
              onChange={(v) => setPage({ width_mm: Math.min(page.width_mm, page.height_mm), height_mm: v })} />
          </div>
        )}
        <p className="text-xs text-slate-500">{page.width_mm} × {page.height_mm} mm</p>
        {outside.length > 0 && (
          <div className="rounded-md bg-amber-50 p-2 text-xs text-amber-800">
            <p className="mb-1.5 flex gap-1"><AlertTriangle size={13} className="mt-0.5 shrink-0" /> {outside.length} element(s) extend past the page.</p>
            <button className="btn btn-secondary py-1 text-xs" onClick={onFitElements}>Move them inside the page</button>
          </div>
        )}
        <ColorField label="Background colour" value={page.background_color} onChange={(v) => setPage({ background_color: v })} />
        <Field label="Background image" hint="Stretched to the full page, e.g. a letterhead or certificate border">
          {page.background_asset_id ? (
            <div className="flex items-center gap-2">
              <img src={assetsById[page.background_asset_id]?.url} alt="" className="checker h-14 w-14 rounded border border-slate-200 object-contain" />
              <button className="btn btn-secondary" onClick={() => onPickAsset((a) => setPage({ background_asset_id: a.id }))}>Change</button>
              <button className="icon-btn" title="Remove" onClick={() => setPage({ background_asset_id: null })}><X size={15} /></button>
            </div>
          ) : (
            <button className="btn btn-secondary w-full" onClick={() => onPickAsset((a) => setPage({ background_asset_id: a.id }))}>
              <ImagePlus size={15} /> Choose image
            </button>
          )}
        </Field>
        {errors.page?.map((e) => (
          <p key={e.path} className="text-xs text-red-600">{e.path}: {e.messages.join(' ')}</p>
        ))}
      </div>

      <div className="panel-section">
        <div className="panel-title">Variable fields ({fields.length})</div>
        {fields.length === 0 ? (
          <p className="text-xs text-slate-500">No variable fields yet. Add a "Variable field", or switch any text, image or QR code to "Variable".</p>
        ) : (
          <ul className="space-y-1">
            {fields.map((f) => (
              <li key={f.id} className="flex items-center gap-2 text-xs">
                <code className="rounded bg-indigo-50 px-1.5 py-0.5 text-indigo-700">{f.key}</code>
                <span className="text-slate-500">{f.type === 'table' ? 'list' : f.type === 'image' ? 'image' : f.data_type || 'string'}</span>
                {f.required && <span className="text-red-500">required</span>}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="px-4 py-3 text-[11px] leading-relaxed text-slate-400">
        Shortcuts: Del delete · Ctrl+D duplicate · Arrows nudge 1mm (Shift 10mm) · Ctrl+Z / Ctrl+Shift+Z undo/redo · Ctrl+S save · Alt while dragging disables snapping · Shift keeps aspect ratio
      </div>
    </div>
  )
}
