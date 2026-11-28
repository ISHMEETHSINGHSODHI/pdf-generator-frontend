import { useEffect, useState } from 'react'
import { AlertTriangle, Check, Copy, ExternalLink, Loader2, Send } from 'lucide-react'
import Modal from '../Modal'
import DataForm, { cleanData } from './DataForm'
import { Api, parseError } from '../../api/client'

function CopyBlock({ text, label }) {
  const [copied, setCopied] = useState(false)
  return (
    <div>
      {label && <div className="field-label">{label}</div>}
      <div className="relative">
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-all rounded-md bg-slate-900 p-3 pr-10 text-xs leading-relaxed text-slate-100">{text}</pre>
        <button
          className="absolute right-1.5 top-1.5 rounded p-1.5 text-slate-300 hover:bg-slate-700"
          title="Copy"
          onClick={() => {
            navigator.clipboard.writeText(text)
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          }}
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
        </button>
      </div>
    </div>
  )
}

function Countdown({ until }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const s = Math.max(0, Math.round((new Date(until) - now) / 1000))
  return <span className={s === 0 ? 'text-red-600' : ''}>{s === 0 ? 'expired' : `expires in ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`}</span>
}

/** Integration docs for the published version + a "try it" form. */
export default function ApiModal({ template, hasUnpublishedChanges, onPublish, onClose }) {
  const [schema, setSchema] = useState(null)
  const [error, setError] = useState(null)
  const [values, setValues] = useState({})
  const [format, setFormat] = useState(template.default_format)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({})
  const published = !!template.current_version

  useEffect(() => {
    if (!published) return
    Api.schema(template.id).then(setSchema).catch((e) => setError(parseError(e).message))
  }, [template.id, template.current_version, published])

  const tryIt = async () => {
    setSending(true)
    setFieldErrors({})
    setResult(null)
    try {
      setResult(await Api.generate(template.slug, { format, data: cleanData(values) }))
    } catch (e) {
      const { message, fieldErrors } = parseError(e)
      setFieldErrors(fieldErrors)
      setResult({ error: message })
    } finally {
      setSending(false)
    }
  }

  const curl = schema && `curl -X POST '${schema.generate_url}' \\\n  -H 'Content-Type: application/json' \\\n  -d '${JSON.stringify(schema.examples.post, null, 2).replace(/'/g, "'\\''")}'`
  const publishedLayout = schema && { elements: schema.fields.map((f) => ({ id: f.key, key: f.key, mode: 'variable', type: f.element_type, data_type: f.data_type, required: f.required, columns: f.columns, max_rows: f.max_rows, default: f.default, validate_as: f.validate_as })) }

  return (
    <Modal title="API" size="lg" onClose={onClose}>
      {!published ? (
        <div className="p-8 text-center">
          <p className="mb-4 text-sm text-slate-600">Publish this template to get its generate URL.</p>
          <button className="btn btn-primary" onClick={onPublish}>Publish now</button>
        </div>
      ) : error ? (
        <p className="p-6 text-sm text-red-600">{error}</p>
      ) : !schema ? (
        <div className="flex justify-center p-10"><Loader2 className="animate-spin text-slate-400" /></div>
      ) : (
        <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0 space-y-5 p-5">
            {hasUnpublishedChanges && (
              <div className="flex items-center gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-800">
                <AlertTriangle size={16} className="shrink-0" />
                <span className="flex-1">You have unpublished changes. The API uses version {schema.version} until you publish.</span>
                <button className="btn btn-secondary py-1 text-xs" onClick={onPublish}>Publish</button>
              </div>
            )}
            <CopyBlock label="Generate URL (GET or POST)" text={schema.generate_url} />

            <div>
              <div className="field-label">Fields (version {schema.version})</div>
              <table className="w-full overflow-hidden rounded-md border border-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs text-slate-600">
                  <tr><th className="px-3 py-1.5">Key</th><th className="px-3 py-1.5">Type</th><th className="px-3 py-1.5">Required</th><th className="px-3 py-1.5">Notes</th></tr>
                </thead>
                <tbody>
                  {schema.fields.map((f) => (
                    <tr key={f.key} className="border-t border-slate-100">
                      <td className="px-3 py-1.5 font-mono text-xs">{f.key}</td>
                      <td className="px-3 py-1.5 text-xs">{f.data_type}</td>
                      <td className="px-3 py-1.5 text-xs">{f.required ? 'yes' : 'no'}</td>
                      <td className="px-3 py-1.5 text-xs text-slate-500">
                        {f.columns && `rows of {${f.columns.map((c) => c.key).join(', ')}}, max ${f.max_rows}`}
                        {f.data_type === 'image' && 'base64 data URI'}
                        {f.data_type === 'date' && 'YYYY-MM-DD or DD-MM-YYYY'}
                        {f.hint}
                        {f.default != null && `default: ${f.default}`}
                      </td>
                    </tr>
                  ))}
                  {schema.fields.length === 0 && <tr><td colSpan={4} className="px-3 py-3 text-center text-xs text-slate-500">No variable fields</td></tr>}
                </tbody>
              </table>
              <p className="mt-1.5 text-xs text-slate-500">
                Options: <code>format</code> = pdf | png | jpg (default {schema.options.format.default}), <code>dpi</code> = 72–{schema.options.dpi.max} for images, <code>file_name</code>.
                Tables in query parameters must be JSON-encoded.
              </p>
            </div>

            <CopyBlock label="Example: GET with query parameters" text={schema.examples.get} />
            <CopyBlock label="Example: POST with JSON" text={curl} />
            <CopyBlock
              label="Response"
              text={JSON.stringify({ document_id: '…', download_url: `${new URL(schema.generate_url).origin}/api/v1/documents/<token>/download/`, format: 'pdf', file_name: `${template.slug}.pdf`, size_bytes: 9258, expires_at: '…', expires_in: 300, template: template.slug, template_version: schema.version }, null, 2)}
            />
          </div>

          <aside className="border-l border-slate-200 bg-slate-50 p-5">
            <div className="panel-title">Try it</div>
            <div className="mb-3">
              <label className="field-label">Format</label>
              <select className="input" value={format} onChange={(e) => setFormat(e.target.value)}>
                <option value="pdf">PDF</option>
                <option value="png">PNG</option>
                <option value="jpg">JPG</option>
              </select>
            </div>
            <DataForm layout={publishedLayout} values={values} onChange={setValues} emptyHint="" errors={fieldErrors} />
            <button className="btn btn-primary mt-4 w-full" onClick={tryIt} disabled={sending}>
              {sending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Generate
            </button>
            {result?.error && <p className="mt-3 rounded-md bg-red-50 p-2 text-xs text-red-700">{result.error}</p>}
            {result?.download_url && (
              <div className="mt-3 space-y-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-xs">
                <p className="font-medium text-emerald-800">{result.file_name} · {(result.size_bytes / 1024).toFixed(1)} KB</p>
                <p className="text-slate-600"><Countdown until={result.expires_at} /></p>
                {result.warnings && <p className="text-amber-700">{result.warnings.join(' ')}</p>}
                <a className="btn btn-secondary w-full" href={result.download_url} target="_blank" rel="noreferrer">
                  <ExternalLink size={14} /> Open download link
                </a>
              </div>
            )}
          </aside>
        </div>
      )}
    </Modal>
  )
}
