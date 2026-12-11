// Organizers: all RSVPs with search, filters, sorting and paging (all kept in the URL),
// seating from the list, and links to add / edit / delete guests.
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Badge, Empty, ErrorMessage, Loading } from '../components/ui'
import { FilterSelect, ListControls, Pagination } from '../components/ListControls'
import { useFetch } from '../hooks/useFetch'
import { pick, useUrlParams } from '../hooks/useUrlParams'
import { deleteGuest, listGuests, seatGuest } from '../services/guestsService'
import { listAllMenu } from '../services/menuService'
import { listTables } from '../services/venuesService'

const DEFAULTS = { search: '', attending: '', seated: '', table_id: '', sort: 'id', order: 'asc', page: '1', limit: '10' }
const SORTS = [['id', 'Added'], ['name', 'Name'], ['surname', 'Surname'], ['amount_of_people', 'Party size']]
const YES_NO = [['true', 'Yes'], ['false', 'No']]

export default function Guests() {
  const location = useLocation()
  const [params, update, reset] = useUrlParams(DEFAULTS)
  const [actionError, setActionError] = useState('')
  const [busyId, setBusyId] = useState(null)

  const lookups = useFetch(async () => {
    const [tables, menu] = await Promise.all([listTables({ limit: 100, sort: 'name' }), listAllMenu()])
    return { tables: tables.items, dishName: Object.fromEntries(menu.map((m) => [m.id, m.name])) }
  }, [])
  const guests = useFetch(() => listGuests(pick(params, Object.keys(DEFAULTS))), [params])

  const run = async (guestId, action) => {
    setActionError('')
    setBusyId(guestId)
    try {
      await action()
      await Promise.all([guests.reload(), lookups.reload()])
    } catch (e) {
      setActionError(e.message)
    } finally {
      setBusyId(null)
    }
  }

  const remove = (guest) => {
    if (!window.confirm(`Delete the RSVP of ${guest.name} ${guest.surname}?`)) return
    run(guest.id, () => deleteGuest(guest.id))
  }

  const back = { back: location.pathname + location.search }
  const error = lookups.error || guests.error

  return (
    <>
      <div className="section-head">
        <h1>Guests</h1>
        <Link to="/guests/new" state={back} className="button primary">+ Add guest</Link>
      </div>
      <ListControls params={params} update={update} reset={reset} sortOptions={SORTS}
        searchPlaceholder="Search by name…">
        <FilterSelect label="Coming" name="attending" params={params} update={update} options={YES_NO} />
        <FilterSelect label="Seated" name="seated" params={params} update={update} options={YES_NO} />
        <FilterSelect label="Table" name="table_id" params={params} update={update}
          options={(lookups.data?.tables ?? []).map((t) => [String(t.id), t.name])} allLabel="Any table" />
      </ListControls>
      <ErrorMessage message={error} onRetry={reset} retryLabel="Reset filters" />
      <ErrorMessage message={actionError} />
      {!guests.data || !lookups.data ? (!error && <Loading />) : guests.data.items.length === 0 ? (
        <Empty>No guests match these filters.</Empty>
      ) : (
        <>
          <div className="scroll">
            <table>
              <thead>
                <tr><th>Guest</th><th>Party</th><th>Table</th><th>Dishes</th><th>Contact</th><th aria-label="Actions" /></tr>
              </thead>
              <tbody>
                {guests.data.items.map((g) => (
                  <tr key={g.id}>
                    <td>
                      <strong>{g.name} {g.surname}</strong><br />
                      {g.user_id ? <Badge tone="blue">self-RSVP</Badge> : <Badge>added by organizer</Badge>}
                    </td>
                    <td>{g.attending ? g.amount_of_people : <Badge tone="red">not coming</Badge>}</td>
                    <td>
                      <select aria-label={`Table for ${g.name} ${g.surname}`} value={g.table_id ?? ''}
                        disabled={!g.attending || busyId === g.id}
                        onChange={(e) => run(g.id, () => seatGuest(g.id, e.target.value ? Number(e.target.value) : null))}>
                        <option value="">Not seated</option>
                        {lookups.data.tables.map((t) => (
                          <option key={t.id} value={t.id}>{t.name} ({t.seats_taken}/{t.capacity})</option>
                        ))}
                      </select>
                    </td>
                    <td>{g.menu_item_ids.map((id) => lookups.data.dishName[id]).filter(Boolean).join(', ') || '—'}</td>
                    <td>{g.contact ? <>{g.contact.phone}<br /><span className="muted">{g.contact.email}</span></> : '—'}</td>
                    <td>
                      <div className="row">
                        <Link to={`/guests/${g.id}`} state={back} className="button small">Edit</Link>
                        <button type="button" className="small danger" disabled={busyId === g.id}
                          onClick={() => remove(g)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={guests.data.page} pages={guests.data.pages} total={guests.data.total}
            onPage={(page) => update({ page })} />
        </>
      )}
    </>
  )
}
