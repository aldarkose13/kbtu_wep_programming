import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * Page state (search, filters, sort, page, open form) lives in the URL query string,
 * so a reload, a shared link or the back button shows exactly the same view.
 *
 * `defaults` lists the keys and their default values; defaults are left out of the URL.
 * `update(changes)` sets keys (empty / default values remove them) and, unless `page`
 * itself is changed, returns to page 1, because a new filter makes the old page meaningless.
 */
export function useUrlParams(defaults) {
  const [searchParams, setSearchParams] = useSearchParams()

  const params = useMemo(() => {
    const values = { ...defaults }
    for (const key of Object.keys(defaults)) {
      if (searchParams.has(key)) values[key] = searchParams.get(key)
    }
    return values
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  const update = (changes, { replace = false } = {}) => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous)
      for (const [key, value] of Object.entries(changes)) {
        if (value === undefined || value === null || value === '' || String(value) === String(defaults[key] ?? '')) {
          next.delete(key)
        } else {
          next.set(key, value)
        }
      }
      if (!('page' in changes) && Object.keys(changes).some((key) => key !== 'edit')) next.delete('page')
      return next
    }, { replace })
  }

  const reset = () => setSearchParams({})

  return [params, update, reset]
}

/** Only the keys the API understands (drops UI-only keys such as `edit`). */
export const pick = (params, keys) => Object.fromEntries(keys.map((key) => [key, params[key]]))
