import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Runs `loader` when `deps` change and tracks loading / error state.
 * Only the newest request may update the state, so fast filter changes cannot
 * show stale results.
 */
export function useFetch(loader, deps) {
  const [state, setState] = useState({ data: null, error: '', loading: true })
  const latest = useRef(0)

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(async () => {
    const id = ++latest.current
    setState((s) => ({ ...s, loading: true, error: '' }))
    try {
      const data = await loader()
      if (id === latest.current) setState({ data, error: '', loading: false })
    } catch (e) {
      if (id === latest.current) setState((s) => ({ ...s, error: e.message, loading: false }))
    }
  }, deps)

  useEffect(() => { load() }, [load])

  return { ...state, reload: load }
}
