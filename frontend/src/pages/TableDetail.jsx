// Organizers: one table and the guests seated at it.
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Empty, ErrorMessage, Loading } from '../components/ui'
import { useFetch } from '../hooks/useFetch'
import { seatGuest } from '../services/guestsService'
import { getTable, listTableGuests } from '../services/venuesService'

export default function TableDetail() {
  const { id } = useParams()
  const [actionError, setActionError] = useState('')
  const { data, error, reload } = useFetch(async () => {
    const [table, guests] = await Promise.all([getTable(id), listTableGuests(id)])
    return { table, guests }
  }, [id])

  const unseat = async (guest) => {
    setActionError('')
    try {
      await seatGuest(guest.id, null)
      reload()
    } catch (e) {
      setActionError(e.message)
    }
  }

  if (error) return <ErrorMessage message={error} onRetry={reload} />
  if (!data) return <Loading />
  const { table, guests } = data
  return (
    <>
      <p><Link to="/tables">‹ All tables</Link></p>
      <h1>Table {table.name}</h1>
      <p>
        {table.seats_taken} of {table.capacity} seats taken{' '}
        <progress max={table.capacity} value={table.seats_taken} />
        {table.venue_id && <> · <Link to={`/venues/${table.venue_id}`}>View venue</Link></>}
      </p>
      <div className="section-head">
        <h2>Seated guests</h2>
        <Link to={`/guests?attending=true&seated=false`} className="button small">Find unseated guests</Link>
      </div>
      <ErrorMessage message={actionError} />
      {guests.length === 0 ? <Empty>Nobody is seated here yet.</Empty> : (
        <table>
          <thead><tr><th>Guest</th><th>Party</th><th aria-label="Actions" /></tr></thead>
          <tbody>
            {guests.map((g) => (
              <tr key={g.id}>
                <td><Link to={`/guests/${g.id}`}>{g.name} {g.surname}</Link></td>
                <td>{g.amount_of_people}</td>
                <td><button type="button" className="small" onClick={() => unseat(g)}>Unseat</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}
