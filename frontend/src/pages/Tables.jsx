// Organizers: tables with search / filters / sorting / paging and an add / edit form (?edit=…).
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Empty, ErrorMessage, Loading } from '../components/ui'
import { FilterSelect, ListControls, Pagination } from '../components/ListControls'
import { useFetch } from '../hooks/useFetch'
import { pick, useUrlParams } from '../hooks/useUrlParams'
import { createTable, deleteTable, getTable, listTables, listVenues, updateTable } from '../services/venuesService'

const DEFAULTS = {
  search: '', venue_id: '', placed: '', available: '', sort: 'name', order: 'asc', page: '1', limit: '10', edit: '',
}
const API_KEYS = ['search', 'venue_id', 'placed', 'available', 'sort', 'order', 'page', 'limit']
const SORTS = [['name', 'Name'], ['capacity', 'Capacity'], ['id', 'Added']]

function TableForm({ table, venues, defaultVenue, onDone }) {
  const [form, setForm] = useState({
    name: table?.name ?? '',
    capacity: table?.capacity ?? 8,
    venue_id: String(table ? table.venue_id ?? '' : defaultVenue ?? ''),
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const field = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) })

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    const body = { name: form.name, capacity: Number(form.capacity), venue_id: form.venue_id ? Number(form.venue_id) : null }
    try {
      await (table ? updateTable(table.id, body) : createTable(body))
      onDone(true)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card wide">
      <h2>{table ? `Edit table ${table.name}` : 'Add table'}</h2>
      <div className="columns three">
        <label>Name<input required maxLength={100} {...field('name')} /></label>
        <label>Seats<input required type="number" min={1} max={50} {...field('capacity')} /></label>
        <label>Venue
          <select {...field('venue_id')}>
            <option value="">Not placed yet</option>
            {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        </label>
      </div>
      <ErrorMessage message={error} />
      <div className="row">
        <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        <button type="button" onClick={() => onDone(false)} disabled={busy}>Cancel</button>
      </div>
    </form>
  )
}

function EditPanel({ edit, venues, defaultVenue, onDone }) {
  const isNew = edit === 'new'
  const { data, error } = useFetch(() => (isNew ? Promise.resolve(null) : getTable(edit)), [edit])
  if (error) return <ErrorMessage message={error} onRetry={() => onDone(false)} retryLabel="Close" />
  if (!isNew && !data) return <Loading />
  return <TableForm key={edit} table={data} venues={venues} defaultVenue={defaultVenue} onDone={onDone} />
}

export default function Tables() {
  const [params, update, reset] = useUrlParams(DEFAULTS)
  const [actionError, setActionError] = useState('')
  const query = JSON.stringify(pick(params, API_KEYS))
  const tables = useFetch(() => listTables(JSON.parse(query)), [query])
  const venues = useFetch(() => listVenues({ limit: 100, sort: 'name' }).then((page) => page.items), [])
  const venueName = Object.fromEntries((venues.data ?? []).map((v) => [v.id, v.name]))

  const done = (changed) => {
    update({ edit: '' })
    if (changed) tables.reload()
  }

  const remove = async (table) => {
    if (!window.confirm(`Delete table ${table.name}? Its guests become unseated.`)) return
    setActionError('')
    try {
      await deleteTable(table.id)
      tables.reload()
    } catch (e) {
      setActionError(e.message)
    }
  }

  return (
    <>
      <div className="section-head">
        <h1>Tables</h1>
        {!params.edit && <button type="button" className="primary" onClick={() => update({ edit: 'new' })}>+ Add table</button>}
      </div>
      {params.edit && venues.data && (
        <EditPanel edit={params.edit} venues={venues.data} defaultVenue={params.venue_id} onDone={done} />
      )}
      <ListControls params={params} update={update} reset={reset} sortOptions={SORTS} searchPlaceholder="Table name…">
        <FilterSelect label="Venue" name="venue_id" params={params} update={update}
          options={(venues.data ?? []).map((v) => [String(v.id), v.name])} allLabel="Any venue" />
        <FilterSelect label="Placed" name="placed" params={params} update={update}
          options={[['true', 'In a venue'], ['false', 'Not placed']]} />
        <FilterSelect label="Free seats" name="available" params={params} update={update}
          options={[['true', 'Has free seats'], ['false', 'Full']]} />
      </ListControls>
      <ErrorMessage message={tables.error || venues.error} onRetry={reset} retryLabel="Reset filters" />
      <ErrorMessage message={actionError} />
      {!tables.data ? (!tables.error && <Loading />) : tables.data.items.length === 0 ? <Empty>No tables match these filters.</Empty> : (
        <>
          <div className="scroll">
            <table>
              <thead><tr><th>Table</th><th>Venue</th><th>Seats taken</th><th aria-label="Actions" /></tr></thead>
              <tbody>
                {tables.data.items.map((t) => (
                  <tr key={t.id}>
                    <td><Link to={`/tables/${t.id}`}><strong>{t.name}</strong></Link></td>
                    <td>{t.venue_id ? <Link to={`/venues/${t.venue_id}`}>{venueName[t.venue_id] ?? `#${t.venue_id}`}</Link> : '—'}</td>
                    <td>{t.seats_taken} / {t.capacity} <progress max={t.capacity} value={t.seats_taken} /></td>
                    <td>
                      <div className="row">
                        <button type="button" className="small" onClick={() => update({ edit: t.id })}>Edit</button>
                        <button type="button" className="small danger" onClick={() => remove(t)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={tables.data.page} pages={tables.data.pages} total={tables.data.total}
            onPage={(page) => update({ page })} />
        </>
      )}
    </>
  )
}
