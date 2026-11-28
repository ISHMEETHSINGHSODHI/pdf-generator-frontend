import { useCallback, useRef, useState } from 'react'

const LIMIT = 100
const COALESCE_MS = 800

/**
 * Undo/redo state. `set(next, { coalesce: 'some-key' })` merges rapid changes
 * with the same key (typing in a field, dragging) into one undo step.
 */
export default function useHistory(initial) {
  const [state, setState] = useState({ past: [], present: initial, future: [] })
  const last = useRef({ key: null, at: 0 })

  const set = useCallback((updater, { coalesce = null } = {}) => {
    setState((s) => {
      const next = typeof updater === 'function' ? updater(s.present) : updater
      if (next === s.present) return s
      const now = Date.now()
      const merge = coalesce && last.current.key === coalesce && now - last.current.at < COALESCE_MS
      last.current = { key: coalesce, at: now }
      return {
        past: merge ? s.past : [...s.past, s.present].slice(-LIMIT),
        present: next,
        future: [],
      }
    })
  }, [])

  /** Replace without creating an undo step (e.g. loading from the server). */
  const reset = useCallback((value) => {
    last.current = { key: null, at: 0 }
    setState({ past: [], present: value, future: [] })
  }, [])

  /** Replace the present value but keep history (server-normalised save result). */
  const replace = useCallback((value) => setState((s) => ({ ...s, present: value })), [])

  const undo = useCallback(() => {
    last.current = { key: null, at: 0 }
    setState((s) => (s.past.length ? { past: s.past.slice(0, -1), present: s.past.at(-1), future: [s.present, ...s.future] } : s))
  }, [])

  const redo = useCallback(() => {
    last.current = { key: null, at: 0 }
    setState((s) => (s.future.length ? { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1) } : s))
  }, [])

  return {
    value: state.present,
    set,
    reset,
    replace,
    undo,
    redo,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
  }
}
