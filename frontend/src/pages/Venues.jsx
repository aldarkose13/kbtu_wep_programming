// Organizers: venues with search / filters / sorting / paging, and an add / edit form.
// The open form is part of the URL (?edit=new or ?edit=<id>), so it survives a reload.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Empty, ErrorMessage, Loading, formatDate, toLocalInput } from '../components/ui'
import { ListControls, Pagination } from '../components/ListControls'
import { useFetch } from '../hooks/useFetch'
import { pick, useUrlParams } from '../hooks/useUrlParams'
import { createVenue, deleteVenue, getVenue, listVenues, updateVenue } from '../services/venuesService'

const DEFAULTS = {
  search: '', booked_from: '', booked_to: '', min_guests: '',
  sort: 'booking_time', order: 'asc', page: '1', limit: '10', edit: '',
}
const API_KEYS = ['search', 'booked_from', 'booked_to', 'min_guests', 'sort', 'order', 'page', 'limit']
const SORTS = [['booking_time', 'Date'], ['name', 'Name'], ['max_guests', 'Capacity'], ['id', 'Added']]
const EMPTY = { name: '', address: '', booking_time: '', max_tables: 10, max_guests: 100 }

function VenueForm({ venue, onDone }) {
  const [form, setForm] = useState(
    venue ? { ...venue, booking_time: toLocalInput(venue.booking_time) } : EMPTY,
  )
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const field = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) })

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    const body = {
      name: form.name, address: form.address, booking_time: form.booking_time,
      max_tables: Number(form.max_tables), max_guests: Number(form.max_guests),
    }
    try {
      await (venue ? updateVenue(venue.id, body) : createVenue(body))
      onDone(true)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card wide">
      <h2>{venue ? `Edit ${venue.name}` : 'Add venue'}</h2>
      <div className="columns">
        <label>Name<input required maxLength={100} {...field('name')} /></label>
        <label>Address<input required maxLength={255} {...field('address')} /></label>
      </div>
      <div className="columns three">
        <label>Date and time<input required type="datetime-local" {...field('booking_time')} /></label>
        <label>Max tables<input required type="number" min={1} max={200} {...field('max_tables')} /></label>
        <label>Max guests<input required type="number" min={1} max={5000} {...field('max_guests')} /></label>
      </div>
      <ErrorMessage message={error} />
      <div className="row">
        <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        <button type="button" onClick={() => onDone(false)} disabled={busy}>Cancel</button>
      </div>
    </form>
  )
}

function EditPanel({ edit, onDone }) {
  const isNew = edit === 'new'
  const { data, error } = useFetch(() => (isNew ? Promise.resolve(null) : getVenue(edit)), [edit])
  if (error) return <ErrorMessage message={error} onRetry={() => onDone(false)} retryLabel="Close" />
  if (!isNew && !data) return <Loading />
  return <VenueForm key={edit} venue={data} onDone={onDone} />
}

export default function Venues() {
  const [params, update, reset] = useUrlParams(DEFAULTS)
  const [actionError, setActionError] = useState('')
  // refetch only when an API parameter changes (opening the form does not)
  const query = JSON.stringify(pick(params, API_KEYS))
  const { data, error, reload } = useFetch(() => listVenues(JSON.parse(query)), [query])

  const done = (changed) => {
    update({ edit: '' })
    if (changed) reload()
  }

  const remove = async (venue) => {
    if (!window.confirm(`Delete ${venue.name}?`)) return
    setActionError('')
    try {
      await deleteVenue(venue.id)
      reload()
    } catch (e) {
      setActionError(e.message)
    }
  }

  return (
    <>
      <div className="section-head">
        <h1>Venues</h1>
        {!params.edit && <button type="button" className="primary" onClick={() => update({ edit: 'new' })}>+ Add venue</button>}
      </div>
      {params.edit && <EditPanel edit={params.edit} onDone={done} />}
      <ListControls params={params} update={update} reset={reset} sortOptions={SORTS}
        searchPlaceholder="Name or address…">
        <label className="compact">From
          <input type="date" value={params.booked_from.slice(0, 10)}
            onChange={(e) => update({ booked_from: e.target.value ? `${e.target.value}T00:00:00` : '' })} />
        </label>
        <label className="compact">To
          <input type="date" value={params.booked_to.slice(0, 10)}
            onChange={(e) => update({ booked_to: e.target.value ? `${e.target.value}T23:59:59` : '' })} />
        </label>
        <label className="compact">Min. guests
          <input type="number" min={1} className="narrow" value={params.min_guests}
            onChange={(e) => update({ min_guests: e.target.value }, { replace: true })} />
        </label>
      </ListControls>
      <ErrorMessage message={error} onRetry={reset} retryLabel="Reset filters" />
      <ErrorMessage message={actionError} />
      {!data ? (!error && <Loading />) : data.items.length === 0 ? <Empty>No venues match these filters.</Empty> : (
        <>
          <div className="scroll">
            <table>
              <thead>
                <tr><th>Venue</th><th>Date</th><th>Tables</th><th>Seats used</th><th aria-label="Actions" /></tr>
              </thead>
              <tbody>
                {data.items.map((v) => (
                  <tr key={v.id}>
                    <td><Link to={`/venues/${v.id}`}><strong>{v.name}</strong></Link><br /><span className="muted">{v.address}</span></td>
                    <td>{formatDate(v.booking_time)}</td>
                    <td>{v.tables_count} / {v.max_tables}</td>
                    <td>{v.capacity_used} / {v.max_guests}</td>
                    <td>
                      <div className="row">
                        <button type="button" className="small" onClick={() => update({ edit: v.id })}>Edit</button>
                        <button type="button" className="small danger" onClick={() => remove(v)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pages={data.pages} total={data.total} onPage={(page) => update({ page })} />
        </>
      )}
    </>
  )
}
