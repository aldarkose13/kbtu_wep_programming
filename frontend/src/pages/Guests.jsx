// Guest manager (logged-in users only): create, edit and delete RSVPs,
// seat guests, choose their dishes (many-to-many) and edit contact info (one-to-one).
import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'
import { ErrorMessage, Loading } from '../ui'

const EMPTY = { name: '', surname: '', attending: true, amount_of_people: 1, phone: '', email: '', notes: '', menu: [] }

const toForm = (guest) => ({
  name: guest.name,
  surname: guest.surname,
  attending: guest.attending,
  amount_of_people: guest.amount_of_people || 1,
  phone: guest.contact?.phone ?? '',
  email: guest.contact?.email ?? '',
  notes: guest.contact?.notes ?? '',
  menu: guest.menu_item_ids,
})

function GuestForm({ guest, menu, onSaved, onCancel }) {
  const [form, setForm] = useState(guest ? toForm(guest) : EMPTY)
  const [saved, setSaved] = useState(guest) // set once the RSVP exists on the server
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const field = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) })

  const toggleDish = (id) =>
    setForm({ ...form, menu: form.menu.includes(id) ? form.menu.filter((x) => x !== id) : [...form.menu, id] })

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    let current = saved
    let rsvpSaved = false
    try {
      const body = {
        name: form.name,
        surname: form.surname,
        attending: form.attending,
        amount_of_people: form.attending ? Number(form.amount_of_people) : 0,
      }
      current = current
        ? await api(`/registration/${current.id}`, { method: 'PUT', body })
        : await api('/registration/', { method: 'POST', body })
      rsvpSaved = true
      setSaved(current) // a retry after a later failure must not create a duplicate

      await api(`/registration/${current.id}/menu-items`, {
        method: 'PUT',
        body: { menu_item_ids: form.attending ? form.menu : [] },
      })

      const contact = current.contact
      if (form.phone.trim()) {
        await api(contact ? `/contacts/${contact.id}` : '/contacts/', {
          method: contact ? 'PUT' : 'POST',
          body: {
            registration_id: current.id,
            phone: form.phone.trim(),
            email: form.email.trim() || null,
            notes: form.notes.trim() || null,
          },
        })
      } else if (contact) {
        await api(`/contacts/${contact.id}`, { method: 'DELETE' })
      }
      onSaved()
    } catch (e) {
      setError(rsvpSaved ? `RSVP saved, but not everything else: ${e.message}` : e.message)
      setBusy(false)
      if (rsvpSaved) onSaved({ keepOpen: true })
    }
  }

  return (
    <form onSubmit={submit} className="card">
      <h2>{guest ? `Edit ${guest.name} ${guest.surname}` : 'Add guest'}</h2>
      <label>Name<input required maxLength={100} {...field('name')} /></label>
      <label>Surname<input required maxLength={100} {...field('surname')} /></label>
      <label className="inline">
        <input type="checkbox" checked={form.attending}
          onChange={(e) => setForm({ ...form, attending: e.target.checked })} />
        Attending
      </label>
      {form.attending && (
        <>
          <label>Party size<input required type="number" min={1} max={10} {...field('amount_of_people')} /></label>
          <fieldset>
            <legend>Dishes</legend>
            {menu.map((item) => (
              <label key={item.id} className="inline">
                <input type="checkbox" checked={form.menu.includes(item.id)} onChange={() => toggleDish(item.id)} />
                {item.name}
              </label>
            ))}
          </fieldset>
        </>
      )}
      <label>Phone (leave empty for no contact info)<input maxLength={30} {...field('phone')} /></label>
      {form.phone && (
        <>
          <label>Email<input type="email" {...field('email')} /></label>
          <label>Notes<input maxLength={500} {...field('notes')} /></label>
        </>
      )}
      <ErrorMessage message={error} />
      <div className="row">
        <button disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        <button type="button" onClick={onCancel} disabled={busy}>Cancel</button>
      </div>
    </form>
  )
}

export default function Guests() {
  const [data, setData] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [editing, setEditing] = useState(null) // null | 'new' | guest
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    setLoadError('')
    try {
      const [guests, tables, menu] = await Promise.all([
        api('/registration/'), api('/tables/'), api('/menu-items/'),
      ])
      setData({ guests, tables, menu })
    } catch (e) {
      setLoadError(e.message)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const run = async (guestId, action) => {
    setActionError('')
    setBusyId(guestId)
    try {
      await action()
      await load()
    } catch (e) {
      setActionError(e.message)
    } finally {
      setBusyId(null)
    }
  }

  const seat = (guest, value) =>
    run(guest.id, () => api(`/registration/${guest.id}/table`, {
      method: 'PATCH',
      body: { table_id: value ? Number(value) : null },
    }))

  const remove = (guest) => {
    if (!window.confirm(`Delete ${guest.name} ${guest.surname}?`)) return
    run(guest.id, async () => {
      await api(`/registration/${guest.id}`, { method: 'DELETE' })
      if (editing?.id === guest.id) setEditing(null)
    })
  }

  const saved = ({ keepOpen } = {}) => {
    if (!keepOpen) setEditing(null)
    load()
  }

  if (loadError) return <ErrorMessage message={loadError} onRetry={load} />
  if (!data) return <Loading />

  const dishName = Object.fromEntries(data.menu.map((m) => [m.id, m.name]))

  return (
    <>
      <h1>Guests</h1>
      {editing ? (
        <GuestForm key={editing.id ?? 'new'} guest={editing === 'new' ? null : editing} menu={data.menu}
          onSaved={saved} onCancel={() => setEditing(null)} />
      ) : (
        <button type="button" onClick={() => setEditing('new')}>Add guest</button>
      )}
      <ErrorMessage message={actionError} />
      {data.guests.length === 0 ? <p>No guests yet.</p> : (
        <div className="scroll">
          <table>
            <thead>
              <tr><th>Guest</th><th>Party</th><th>Table</th><th>Dishes</th><th>Contact</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {data.guests.map((g) => (
                <tr key={g.id}>
                  <td>{g.name} {g.surname}</td>
                  <td>{g.attending ? g.amount_of_people : 'Not coming'}</td>
                  <td>
                    <select aria-label={`Table for ${g.name} ${g.surname}`} value={g.table_id ?? ''}
                      disabled={!g.attending || busyId === g.id} onChange={(e) => seat(g, e.target.value)}>
                      <option value="">Not seated</option>
                      {data.tables.map((t) => (
                        <option key={t.id} value={t.id}>{t.name} ({t.seats_taken}/{t.capacity})</option>
                      ))}
                    </select>
                  </td>
                  <td>{g.menu_item_ids.map((id) => dishName[id]).filter(Boolean).join(', ') || '—'}</td>
                  <td>{g.contact ? <>{g.contact.phone}<br />{g.contact.email}</> : '—'}</td>
                  <td>
                    <div className="row">
                      <button type="button" onClick={() => setEditing(g)}>Edit</button>
                      <button type="button" disabled={busyId === g.id} onClick={() => remove(g)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
