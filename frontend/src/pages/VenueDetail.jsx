// Organizers: one venue and the tables placed in it.
import { Link, useParams } from 'react-router-dom'
import { Empty, ErrorMessage, Loading, formatDate } from '../components/ui'
import { useFetch } from '../hooks/useFetch'
import { getVenue, listVenueTables } from '../services/venuesService'

export default function VenueDetail() {
  const { id } = useParams()
  const { data, error, reload } = useFetch(async () => {
    const [venue, tables] = await Promise.all([getVenue(id), listVenueTables(id)])
    return { venue, tables }
  }, [id])

  if (error) return <ErrorMessage message={error} onRetry={reload} />
  if (!data) return <Loading />
  const { venue, tables } = data
  return (
    <>
      <p><Link to="/venues">‹ All venues</Link></p>
      <h1>{venue.name}</h1>
      <dl className="card details">
        <dt>Address</dt><dd>{venue.address}</dd>
        <dt>Date</dt><dd>{formatDate(venue.booking_time)}</dd>
        <dt>Tables</dt><dd>{venue.tables_count} of {venue.max_tables}</dd>
        <dt>Seats</dt><dd>{venue.capacity_used} of {venue.max_guests} guests</dd>
      </dl>
      <div className="section-head">
        <h2>Tables here</h2>
        <Link to={`/tables?venue_id=${venue.id}&edit=new`} className="button primary small">+ Add table</Link>
      </div>
      {tables.length === 0 ? <Empty>No tables placed in this venue yet.</Empty> : (
        <div className="grid">
          {tables.map((t) => (
            <Link key={t.id} to={`/tables/${t.id}`} className="tile">
              <h3>{t.name}</h3>
              <p className="muted">{t.seats_taken} of {t.capacity} seats taken</p>
              <progress max={t.capacity} value={t.seats_taken} />
            </Link>
          ))}
        </div>
      )}
    </>
  )
}
