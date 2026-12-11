// Organizers: the menu with search / filters / sorting / paging and an add / edit form (?edit=…).
import { useState } from 'react'
import { Badge, Empty, ErrorMessage, Loading } from '../components/ui'
import { FilterSelect, ListControls, Pagination } from '../components/ListControls'
import { useFetch } from '../hooks/useFetch'
import { pick, useUrlParams } from '../hooks/useUrlParams'
import {
  COURSES, createMenuItem, deleteMenuItem, listMenu, patchMenuItem, updateMenuItem,
} from '../services/menuService'

const DEFAULTS = { search: '', course: '', vegetarian: '', sort: 'course', order: 'asc', page: '1', limit: '10', edit: '' }
const API_KEYS = ['search', 'course', 'vegetarian', 'sort', 'order', 'page', 'limit']
const SORTS = [['course', 'Course'], ['name', 'Name'], ['id', 'Added']]

function MenuForm({ item, onDone }) {
  const [form, setForm] = useState(item ?? { name: '', course: 'main', is_vegetarian: false })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    const body = { name: form.name, course: form.course, is_vegetarian: form.is_vegetarian }
    try {
      await (item ? updateMenuItem(item.id, body) : createMenuItem(body))
      onDone(true)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card wide">
      <h2>{item ? `Edit ${item.name}` : 'Add dish'}</h2>
      <div className="columns three">
        <label>Name<input required maxLength={100} value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label>Course
          <select value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })}>
            {COURSES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="inline">
          <input type="checkbox" checked={form.is_vegetarian}
            onChange={(e) => setForm({ ...form, is_vegetarian: e.target.checked })} />
          Vegetarian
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

export default function Menu() {
  const [params, update, reset] = useUrlParams(DEFAULTS)
  const [actionError, setActionError] = useState('')
  const query = JSON.stringify(pick(params, API_KEYS))
  const { data, error, reload } = useFetch(() => listMenu(JSON.parse(query)), [query])
  // the item being edited: from this page, if it is on it
  const editing = params.edit && params.edit !== 'new'
    ? data?.items.find((m) => String(m.id) === params.edit)
    : null

  const run = async (action) => {
    setActionError('')
    try {
      await action()
      reload()
    } catch (e) {
      setActionError(e.message)
    }
  }

  const done = (changed) => {
    update({ edit: '' })
    if (changed) reload()
  }

  return (
    <>
      <div className="section-head">
        <h1>Menu</h1>
        {!params.edit && <button type="button" className="primary" onClick={() => update({ edit: 'new' })}>+ Add dish</button>}
      </div>
      {params.edit === 'new' && <MenuForm onDone={done} />}
      {editing && <MenuForm key={editing.id} item={editing} onDone={done} />}
      <ListControls params={params} update={update} reset={reset} sortOptions={SORTS} searchPlaceholder="Dish name…">
        <FilterSelect label="Course" name="course" params={params} update={update} options={COURSES.map((c) => [c, c])} />
        <FilterSelect label="Vegetarian" name="vegetarian" params={params} update={update}
          options={[['true', 'Vegetarian'], ['false', 'Not vegetarian']]} />
      </ListControls>
      <ErrorMessage message={error} onRetry={reset} retryLabel="Reset filters" />
      <ErrorMessage message={actionError} />
      {!data ? (!error && <Loading />) : data.items.length === 0 ? <Empty>No dishes match these filters.</Empty> : (
        <>
          <div className="scroll">
            <table>
              <thead><tr><th>Dish</th><th>Course</th><th>Vegetarian</th><th aria-label="Actions" /></tr></thead>
              <tbody>
                {data.items.map((m) => (
                  <tr key={m.id}>
                    <td><strong>{m.name}</strong></td>
                    <td><Badge>{m.course}</Badge></td>
                    <td>
                      {/* quick partial update: PATCH only this field */}
                      <label className="inline">
                        <input type="checkbox" checked={m.is_vegetarian} aria-label={`${m.name} is vegetarian`}
                          onChange={(e) => run(() => patchMenuItem(m.id, { is_vegetarian: e.target.checked }))} />
                        {m.is_vegetarian ? 'yes' : 'no'}
                      </label>
                    </td>
                    <td>
                      <div className="row">
                        <button type="button" className="small" onClick={() => update({ edit: m.id })}>Edit</button>
                        <button type="button" className="small danger"
                          onClick={() => window.confirm(`Delete ${m.name}? Guests who chose it lose it.`) && run(() => deleteMenuItem(m.id))}>
                          Delete
                        </button>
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
