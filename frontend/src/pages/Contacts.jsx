// Organizers: the guests' contact details as a searchable phone book.
import { Link } from 'react-router-dom'
import { Empty, ErrorMessage, Loading } from '../components/ui'
import { FilterSelect, ListControls, Pagination } from '../components/ListControls'
import { useFetch } from '../hooks/useFetch'
import { pick, useUrlParams } from '../hooks/useUrlParams'
import { listContacts } from '../services/guestsService'

const DEFAULTS = { search: '', has_email: '', sort: 'id', order: 'asc', page: '1', limit: '10' }
const SORTS = [['id', 'Added'], ['phone', 'Phone'], ['email', 'Email']]

export default function Contacts() {
  const [params, update, reset] = useUrlParams(DEFAULTS)
  const { data, error } = useFetch(() => listContacts(pick(params, Object.keys(DEFAULTS))), [params])

  return (
    <>
      <h1>Contacts</h1>
      <ListControls params={params} update={update} reset={reset} sortOptions={SORTS}
        searchPlaceholder="Phone, email or notes…">
        <FilterSelect label="Email" name="has_email" params={params} update={update}
          options={[['true', 'Has email'], ['false', 'No email']]} />
      </ListControls>
      <ErrorMessage message={error} onRetry={reset} retryLabel="Reset filters" />
      {!data ? (!error && <Loading />) : data.items.length === 0 ? <Empty>No contacts found.</Empty> : (
        <>
          <div className="scroll">
            <table>
              <thead><tr><th>Phone</th><th>Email</th><th>Notes</th><th aria-label="Guest" /></tr></thead>
              <tbody>
                {data.items.map((c) => (
                  <tr key={c.id}>
                    <td><a href={`tel:${c.phone.replace(/[^+0-9]/g, '')}`}>{c.phone}</a></td>
                    <td>{c.email ? <a href={`mailto:${c.email}`}>{c.email}</a> : '—'}</td>
                    <td>{c.notes ?? '—'}</td>
                    <td><Link to={`/guests/${c.registration_id}`} className="button small">Guest</Link></td>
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
