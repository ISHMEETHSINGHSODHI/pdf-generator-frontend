import { useEffect, useState } from 'react'
import { Download, Loader2, RefreshCw } from 'lucide-react'
import Modal from '../Modal'
import DataForm, { cleanData } from './DataForm'
import { Api, parseBlobError } from '../../api/client'

/** Server-rendered preview of the current (possibly unsaved) layout. */
export default function PreviewModal({ templateId, layout, defaultFormat, values, onValues, onClose }) {
  const [format, setFormat] = useState(defaultFormat || 'pdf')
  const [dpi, setDpi] = useState(110)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({})

  const render = async () => {
    setLoading(true)
    setError(null)
    setFieldErrors({})
    try {
      const r = await Api.preview(templateId, { layout, data: cleanData(values), format, dpi })
      setResult((old) => {
        if (old) URL.revokeObjectURL(old.url)
        return { ...r, url: URL.createObjectURL(r.blob) }
      })
    } catch (e) {
      const { message, fieldErrors } = await parseBlobError(e)
      setError(message)
      setFieldErrors(fieldErrors)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    render()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => () => result && URL.revokeObjectURL(result.url), [result])

  const isPdf = result?.contentType?.includes('pdf')
  const ext = format === 'jpg' ? 'jpg' : format

  return (
    <Modal title="Preview" size="xl" onClose={onClose}>
      <div className="flex h-[80vh] min-h-0">
        <aside className="w-80 shrink-0 overflow-y-auto border-r border-slate-200 p-4">
          <div className="mb-4 grid grid-cols-2 gap-2">
            <div>
              <label className="field-label">Format</label>
              <select className="input" value={format} onChange={(e) => setFormat(e.target.value)}>
                <option value="pdf">PDF</option>
                <option value="png">PNG</option>
                <option value="jpg">JPG</option>
              </select>
            </div>
            {format !== 'pdf' && (
              <div>
                <label className="field-label">DPI</label>
                <input type="number" className="input" min={72} max={300} value={dpi} onChange={(e) => setDpi(Number(e.target.value))} />
              </div>
            )}
          </div>
          <p className="mb-3 text-xs text-slate-500">Fill in values to test. Empty fields use sample data.</p>
          <DataForm layout={layout} values={values} onChange={onValues} errors={fieldErrors} />
          <button className="btn btn-primary mt-4 w-full" onClick={render} disabled={loading}>
            {loading ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} Render preview
          </button>
          {error && <p className="mt-3 rounded-md bg-red-50 p-2 text-xs text-red-700">{error}</p>}
          {result && (
            <div className="mt-3 space-y-1 text-xs text-slate-500">
              <p>Rendered in {result.renderMs} ms · {(result.blob.size / 1024).toFixed(1)} KB</p>
              {result.warnings && <p className="text-amber-700">{result.warnings}</p>}
              <a className="btn btn-secondary mt-1 w-full" href={result.url} download={`preview.${ext}`}>
                <Download size={14} /> Download
              </a>
            </div>
          )}
        </aside>
        <div className="relative min-w-0 flex-1 bg-slate-200">
          {loading && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-200/60">
              <Loader2 className="animate-spin text-indigo-600" size={28} />
            </div>
          )}
          {result && (isPdf ? (
            <iframe title="preview" src={result.url} className="h-full w-full border-0" />
          ) : (
            <div className="flex h-full items-start justify-center overflow-auto p-6">
              <img src={result.url} alt="preview" className="max-w-full bg-white shadow-xl" />
            </div>
          ))}
        </div>
      </div>
    </Modal>
  )
}
