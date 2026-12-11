import { useEffect, useState } from 'react'

/**
 * Search box, extra filters (children), sort field and direction for a list page.
 * Works with `useUrlParams`: `params` holds the current values, `update` changes them.
 */
export function ListControls({ params, update, reset, sortOptions, searchPlaceholder = 'Search…', children }) {
  const [text, setText] = useState(params.search ?? '')

  // follow the URL when it changes from elsewhere (back button, reset)
  useEffect(() => { setText(params.search ?? '') }, [params.search])

  // wait for a pause in typing before searching
  useEffect(() => {
    if (text === (params.search ?? '')) return undefined
    const timer = setTimeout(() => update({ search: text.trim() }, { replace: true }), 350)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])

  return (
    <div className="toolbar" role="search">
      <input
        type="search"
        aria-label="Search"
        placeholder={searchPlaceholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {children}
      <label className="compact">
        Sort
        <select value={params.sort} onChange={(e) => update({ sort: e.target.value })}>
          {sortOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <button
        type="button"
        className="small"
        aria-label={params.order === 'desc' ? 'Sort descending' : 'Sort ascending'}
        onClick={() => update({ order: params.order === 'desc' ? 'asc' : 'desc' })}
      >
        {params.order === 'desc' ? '↓ Desc' : '↑ Asc'}
      </button>
      {reset && <button type="button" className="small link" onClick={reset}>Reset</button>}
    </div>
  )
}

/** A select bound to one URL parameter. `options` is a list of [value, label]. */
export function FilterSelect({ label, name, params, update, options, allLabel = 'All' }) {
  return (
    <label className="compact">
      {label}
      <select value={params[name] ?? ''} onChange={(e) => update({ [name]: e.target.value })}>
        <option value="">{allLabel}</option>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  )
}

export function Pagination({ page, pages, total, onPage }) {
  return (
    <div className="pagination">
      <button type="button" className="small" disabled={page <= 1} onClick={() => onPage(page - 1)}>‹ Prev</button>
      <span>Page {page} of {pages} · {total} total</span>
      <button type="button" className="small" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next ›</button>
    </div>
  )
}
