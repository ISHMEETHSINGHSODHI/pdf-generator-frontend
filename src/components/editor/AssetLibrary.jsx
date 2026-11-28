import { useRef, useState } from 'react'
import { Loader2, Trash2, Upload } from 'lucide-react'
import Modal from '../Modal'
import { Api, parseError } from '../../api/client'
import { useToast } from '../Toast'

const MAX_MB = 5

export default function AssetLibrary({ assets, onAssetsChange, onSelect, onClose }) {
  const [uploading, setUploading] = useState(0)
  const [dragOver, setDragOver] = useState(false)
  const input = useRef(null)
  const toast = useToast()

  const upload = async (files) => {
    const list = [...files].filter((f) => {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type)) {
        toast(`${f.name}: only PNG, JPEG and WEBP are allowed`, 'error')
        return false
      }
      if (f.size > MAX_MB * 1024 * 1024) {
        toast(`${f.name}: larger than ${MAX_MB} MB`, 'error')
        return false
      }
      return true
    })
    setUploading((n) => n + list.length)
    for (const f of list) {
      try {
        const asset = await Api.uploadAsset(f)
        onAssetsChange((a) => [asset, ...a])
      } catch (e) {
        const { message, fieldErrors } = parseError(e)
        toast(`${f.name}: ${fieldErrors.file?.join(' ') || message}`, 'error')
      } finally {
        setUploading((n) => n - 1)
      }
    }
  }

  const remove = async (asset) => {
    if (!confirm('Delete this image?')) return
    try {
      await Api.deleteAsset(asset.id)
      onAssetsChange((a) => a.filter((x) => x.id !== asset.id))
    } catch (e) {
      const data = e?.response?.data
      toast(data?.used_in ? `In use by: ${data.used_in.join(', ')}` : parseError(e).message, 'error')
    }
  }

  return (
    <Modal title="Images" size="lg" onClose={onClose}>
      <div className="p-5">
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); upload(e.dataTransfer.files) }}
          onClick={() => input.current?.click()}
          className={`mb-5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed py-8 text-sm transition ${
            dragOver ? 'border-indigo-500 bg-indigo-50' : 'border-slate-300 hover:bg-slate-50'
          }`}
        >
          {uploading > 0 ? <Loader2 className="mb-2 animate-spin text-indigo-600" /> : <Upload className="mb-2 text-slate-400" />}
          <p className="font-medium">{uploading > 0 ? `Uploading ${uploading}…` : 'Drop images here or click to upload'}</p>
          <p className="text-xs text-slate-500">PNG, JPEG or WEBP · up to {MAX_MB} MB · PNG keeps transparency</p>
          <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = '' }} />
        </div>

        {assets.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No images uploaded yet.</p>
        ) : (
          <>
          {onSelect && <p className="mb-2 text-xs text-slate-500">Click an image to place it on the page.</p>}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
            {assets.map((a) => (
              <div key={a.id} className="group relative overflow-hidden rounded-lg border border-slate-200 hover:border-indigo-400">
                <button className="checker block h-28 w-full" onClick={() => onSelect && onSelect(a)} title={onSelect ? 'Use this image' : a.original_name}>
                  <img src={a.url} alt={a.original_name} className="h-full w-full object-contain" />
                </button>
                <div className="flex items-center gap-1 border-t border-slate-200 bg-white px-2 py-1">
                  <span className="min-w-0 flex-1 truncate text-[11px] text-slate-600" title={a.original_name}>{a.original_name}</span>
                  <span className="text-[10px] text-slate-400">{a.width_px}×{a.height_px}</span>
                </div>
                <button
                  className="icon-btn absolute right-1 top-1 h-7 w-7 bg-white/90 text-red-600 opacity-0 shadow group-hover:opacity-100"
                  onClick={() => remove(a)}
                  title="Delete"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
          </>
        )}
      </div>
    </Modal>
  )
}
