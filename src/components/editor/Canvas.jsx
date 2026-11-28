import { useEffect, useRef, useState } from 'react'
import ElementView from './ElementView'
import { PX_PER_MM, round } from '../../lib/elements'

const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']
const HANDLE_POS = {
  nw: { left: 0, top: 0, cursor: 'nwse-resize' },
  n: { left: '50%', top: 0, cursor: 'ns-resize' },
  ne: { left: '100%', top: 0, cursor: 'nesw-resize' },
  e: { left: '100%', top: '50%', cursor: 'ew-resize' },
  se: { left: '100%', top: '100%', cursor: 'nwse-resize' },
  s: { left: '50%', top: '100%', cursor: 'ns-resize' },
  sw: { left: 0, top: '100%', cursor: 'nesw-resize' },
  w: { left: 0, top: '50%', cursor: 'ew-resize' },
}
const GUIDE_THRESHOLD_PX = 6

/**
 * The page canvas. Everything inside the page is laid out in real mm/pt and
 * scaled with a CSS transform, so text metrics match the PDF renderer.
 */
export default function Canvas({
  layout,
  selectedId,
  onSelect,
  onMove,
  zoom,
  grid,
  snap,
  assetsById,
  errorIds,
}) {
  const { page, elements } = layout
  const pw = page.width_mm
  const ph = page.height_mm
  const scale = PX_PER_MM * zoom
  const drag = useRef(null)
  const [guides, setGuides] = useState([])

  useEffect(() => {
    const onPointerMove = (e) => {
      const d = drag.current
      if (!d) return
      e.preventDefault()
      const dx = (e.clientX - d.startX) / scale
      const dy = (e.clientY - d.startY) / scale
      const doSnap = snap && !e.altKey
      const step = doSnap ? grid : 0
      const q = (v) => (step ? Math.round(v / step) * step : v)
      const o = d.orig
      let { x, y, w, h } = o

      if (d.mode === 'move') {
        x = q(o.x + dx)
        y = q(o.y + dy)
        // alignment guides against page + other elements
        const g = []
        if (doSnap) {
          const thr = GUIDE_THRESHOLD_PX / scale
          const xs = [0, pw / 2, pw, ...d.others.flatMap((b) => [b.x, b.x + b.w / 2, b.x + b.w])]
          const ys = [0, ph / 2, ph, ...d.others.flatMap((b) => [b.y, b.y + b.h / 2, b.y + b.h])]
          const fit = (pos, size, targets) => {
            for (const [off, t] of [0, size / 2, size].flatMap((off) => targets.map((t) => [off, t]))) {
              if (Math.abs(pos + off - t) < thr) return { pos: t - off, line: t }
            }
            return null
          }
          const fx = fit(o.x + dx, w, xs)
          const fy = fit(o.y + dy, h, ys)
          if (fx) { x = fx.pos; g.push({ axis: 'x', at: fx.line }) }
          if (fy) { y = fy.pos; g.push({ axis: 'y', at: fy.line }) }
        }
        setGuides(g)
        x = Math.min(Math.max(0, x), pw - w)
        y = Math.min(Math.max(0, y), ph - h)
      } else {
        const hd = d.handle
        const minW = d.isLine && o.w === 0 ? 0 : 1
        const minH = d.isLine && o.h === 0 ? 0 : 1
        if (hd.includes('e')) w = Math.min(pw - o.x, Math.max(minW, q(o.x + o.w + dx) - o.x))
        if (hd.includes('s')) h = Math.min(ph - o.y, Math.max(minH, q(o.y + o.h + dy) - o.y))
        if (hd.includes('w')) {
          const nx = Math.min(Math.max(0, q(o.x + dx)), o.x + o.w - minW)
          w = o.x + o.w - nx
          x = nx
        }
        if (hd.includes('n')) {
          const ny = Math.min(Math.max(0, q(o.y + dy)), o.y + o.h - minH)
          h = o.y + o.h - ny
          y = ny
        }
        if (d.keepRatio && o.w > 0 && o.h > 0 && (hd.length === 2)) {
          const ratio = o.w / o.h
          if (w / h > ratio) w = h * ratio
          else h = w / ratio
          if (hd.includes('w')) x = o.x + o.w - w
          if (hd.includes('n')) y = o.y + o.h - h
        }
      }
      onMove(d.id, { x: round(x), y: round(y), w: round(w), h: round(h) }, d.gesture)
    }
    const onPointerUp = () => {
      drag.current = null
      setGuides([])
    }
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
    }
  }, [scale, snap, grid, pw, ph, onMove])

  const startDrag = (e, el, mode, handle) => {
    if (e.button !== 0) return
    e.stopPropagation()
    e.preventDefault()
    onSelect(el.id)
    drag.current = {
      id: el.id,
      mode,
      handle,
      startX: e.clientX,
      startY: e.clientY,
      orig: { x: el.x, y: el.y, w: el.w, h: el.h },
      others: elements.filter((o) => o.id !== el.id),
      isLine: el.type === 'shape' && el.shape === 'line',
      keepRatio: e.shiftKey || (el.type === 'image' && el.mode === 'static') || el.type === 'qrcode',
      gesture: `drag-${el.id}-${Date.now()}`,
    }
  }

  const bgAsset = page.background_asset_id ? assetsById[page.background_asset_id] : null
  const sorted = [...elements].sort((a, b) => (a.z || 0) - (b.z || 0))
  const handleSize = 8 / zoom

  return (
    <div className="p-10" onPointerDown={() => onSelect(null)}>
      <div className="mx-auto shadow-xl" style={{ width: pw * scale, height: ph * scale }}>
        <div
          className="relative origin-top-left overflow-hidden"
          style={{
            width: `${pw}mm`,
            height: `${ph}mm`,
            transform: `scale(${zoom})`,
            backgroundColor: page.background_color || '#ffffff',
            backgroundImage: bgAsset ? `url("${bgAsset.url}")` : undefined,
            backgroundSize: '100% 100%',
          }}
        >
          {grid > 0 && snap && zoom >= 0.6 && (
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(148,163,184,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.18) 1px, transparent 1px)',
                backgroundSize: `${Math.max(grid, 5)}mm ${Math.max(grid, 5)}mm`,
              }}
            />
          )}

          {sorted.map((el) => {
            const selected = el.id === selectedId
            const isLine = el.type === 'shape' && el.shape === 'line'
            const thickness = isLine ? Math.max(el.style.border_width_mm, 0.1) : 0
            return (
              <div
                key={el.id}
                onPointerDown={(e) => startDrag(e, el, 'move')}
                className="absolute cursor-move"
                style={{
                  left: `${el.x}mm`,
                  top: `${el.y}mm`,
                  width: `${isLine && el.w === 0 ? thickness : el.w}mm`,
                  height: `${isLine && el.h === 0 ? thickness : el.h}mm`,
                  zIndex: el.z || 0,
                  transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                }}
              >
                <div className="h-full w-full overflow-hidden">
                  <ElementView el={el} asset={el.asset_id ? assetsById[el.asset_id] : null} />
                </div>
                <div
                  className={`pointer-events-none absolute ${
                    errorIds.has(el.id)
                      ? 'outline-2 outline-red-500'
                      : selected
                        ? 'outline-2 outline-indigo-600'
                        : 'outline-1 outline-transparent hover:outline-indigo-300'
                  }`}
                  style={{ inset: isLine ? -2 / zoom : 0, outlineStyle: 'solid', outlineWidth: `${(selected ? 2 : 1) / zoom}px` }}
                />
                {selected &&
                  HANDLES.filter((hd) => !isLine || (el.h === 0 ? ['e', 'w'] : el.w === 0 ? ['n', 's'] : HANDLES).includes(hd)).map((hd) => (
                    <div
                      key={hd}
                      onPointerDown={(e) => startDrag(e, el, 'resize', hd)}
                      className="absolute rounded-sm border border-indigo-600 bg-white"
                      style={{
                        ...HANDLE_POS[hd],
                        width: handleSize,
                        height: handleSize,
                        marginLeft: -handleSize / 2,
                        marginTop: -handleSize / 2,
                        borderWidth: 1 / zoom,
                        zIndex: 10000,
                      }}
                    />
                  ))}
              </div>
            )
          })}

          {guides.map((g, i) => (
            <div
              key={i}
              className="pointer-events-none absolute bg-pink-500"
              style={
                g.axis === 'x'
                  ? { left: `${g.at}mm`, top: 0, bottom: 0, width: 1 / zoom, zIndex: 20000 }
                  : { top: `${g.at}mm`, left: 0, right: 0, height: 1 / zoom, zIndex: 20000 }
              }
            />
          ))}
        </div>
      </div>
    </div>
  )
}
