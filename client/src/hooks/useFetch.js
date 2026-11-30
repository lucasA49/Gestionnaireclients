import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * const { data, loading, error, reload, setData } = useFetch(() => service.list(), [deps])
 * reload() relance la requête sans faire clignoter l'écran (loading reste false).
 */
export function useFetch(fetcher, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null })
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher
  const requestId = useRef(0)

  const run = useCallback((silent) => {
    const id = ++requestId.current
    if (!silent) setState((s) => ({ ...s, loading: true, error: null }))
    return fetcherRef
      .current()
      .then((data) => id === requestId.current && setState({ data, loading: false, error: null }))
      .catch((error) => id === requestId.current && setState((s) => ({ ...s, loading: false, error })))
  }, [])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => void run(false), deps)

  const reload = useCallback(() => run(true), [run])
  const setData = useCallback((updater) => setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater })), [])

  return { ...state, reload, setData }
}
