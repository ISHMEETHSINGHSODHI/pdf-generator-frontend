import { Image as ImageIcon, QrCode } from 'lucide-react'

// Renders an element with the same CSS units (mm / pt) the backend uses in
// rendering/html_builder.py, so the canvas closely matches the PDF.

const FALLBACK_FONTS = "'Noto Sans Devanagari', 'Noto Sans', 'DejaVu Sans', sans-serif"
const VALIGN = { top: 'flex-start', middle: 'center', bottom: 'flex-end' }

const fontStack = (f) => `'${f || 'Noto Sans'}', ${FALLBACK_FONTS}`

function textCss(s) {
  return {
    fontFamily: fontStack(s.font_family),
    fontSize: `${s.font_size}pt`,
    color: s.color,
    textAlign: s.align,
    lineHeight: s.line_height,
    fontWeight: s.bold ? 700 : 400,
    fontStyle: s.italic ? 'italic' : 'normal',
    letterSpacing: s.letter_spacing ? `${s.letter_spacing}pt` : undefined,
    textDecoration: s.underline ? 'underline' : undefined,
    textTransform: s.uppercase ? 'uppercase' : undefined,
  }
}

function border(s) {
  return s.border_width_mm > 0 && s.border_color ? `${s.border_width_mm}mm solid ${s.border_color}` : undefined
}

function Placeholder({ icon: Icon, label }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-0.5 overflow-hidden border border-dashed border-indigo-400 bg-indigo-50/70 text-indigo-600">
      <Icon style={{ width: '5mm', height: '5mm' }} strokeWidth={1.5} />
      <span style={{ fontSize: '7pt', fontFamily: 'Noto Sans' }} className="max-w-full truncate px-1">
        {label}
      </span>
    </div>
  )
}

export default function ElementView({ el, asset }) {
  switch (el.type) {
    case 'text': {
      const s = el.style
      const isVar = el.mode === 'variable'
      const text = isVar ? `{${el.key || '?'}}` : el.content
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: VALIGN[s.valign],
            padding: `${s.padding_mm}mm`,
            border: border(s),
            backgroundColor: s.background_color || (isVar ? 'rgba(99,102,241,0.08)' : undefined),
            boxSizing: 'border-box',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              ...textCss(s),
              whiteSpace: s.overflow === 'clip' ? 'pre' : 'pre-wrap',
              overflowWrap: 'break-word',
              color: isVar ? '#4f46e5' : s.color,
            }}
          >
            {text}
          </div>
        </div>
      )
    }

    case 'image':
      if (el.mode === 'variable') return <Placeholder icon={ImageIcon} label={`{${el.key || '?'}}`} />
      if (!asset) return <Placeholder icon={ImageIcon} label="Choose an image" />
      return (
        <img
          src={asset.url}
          alt=""
          draggable={false}
          style={{ width: '100%', height: '100%', objectFit: el.fit, opacity: el.opacity ?? 1, display: 'block' }}
        />
      )

    case 'shape': {
      const s = el.style
      if (el.shape === 'line') {
        return <div style={{ width: '100%', height: '100%', backgroundColor: s.border_color }} />
      }
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            boxSizing: 'border-box',
            backgroundColor: s.fill_color || undefined,
            border: border(s),
            borderRadius: el.shape === 'ellipse' ? '50%' : s.radius_mm ? `${s.radius_mm}mm` : undefined,
          }}
        />
      )
    }

    case 'qrcode':
      return (
        <div
          className="flex h-full w-full flex-col items-center justify-center"
          style={{ backgroundColor: el.style.background_color, color: el.style.color }}
        >
          <QrCode style={{ width: '70%', height: '70%' }} strokeWidth={1.25} />
          {el.mode === 'variable' && (
            <span style={{ fontSize: '6pt', fontFamily: 'Noto Sans' }} className="max-w-full truncate px-0.5 text-indigo-600">
              {`{${el.key || '?'}}`}
            </span>
          )}
        </div>
      )

    case 'table': {
      const s = el.style
      const b = s.border_width_mm > 0 ? `${s.border_width_mm}mm solid ${s.border_color}` : 'none'
      const cell = { border: b, padding: `${s.cell_padding_mm}mm`, overflow: 'hidden', verticalAlign: 'top' }
      const sampleRows = Math.min(3, el.max_rows || 3)
      return (
        <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', ...textCss(s) }}>
          <colgroup>
            {el.columns.map((c, i) => (
              <col key={i} style={c.width_mm ? { width: `${c.width_mm}mm` } : undefined} />
            ))}
          </colgroup>
          {el.show_header !== false && (
            <thead>
              <tr>
                {el.columns.map((c, i) => (
                  <th
                    key={i}
                    style={{
                      ...cell,
                      textAlign: c.align,
                      backgroundColor: s.header_background,
                      color: s.header_color,
                      fontWeight: s.header_bold ? 700 : 400,
                    }}
                  >
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {Array.from({ length: sampleRows }, (_, r) => (
              <tr key={r}>
                {el.columns.map((c, i) => (
                  <td
                    key={i}
                    style={{
                      ...cell,
                      textAlign: c.align,
                      color: '#94a3b8',
                      backgroundColor: s.stripe_color && r % 2 === 1 ? s.stripe_color : undefined,
                    }}
                  >
                    {`{${c.key}}`}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )
    }

    default:
      return null
  }
}
