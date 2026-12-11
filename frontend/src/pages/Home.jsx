// Home page. Content depends on who is looking:
// - visitors see the public venues and menu and an invitation to sign up / log in
// - logged-in users also see the status of their own RSVP
// - organizers and admins also get an overview of the wedding with links to manage it
import { Link } from 'react-router-dom'
import { hasRole, useAuth } from '../auth'
import { Badge, Empty, ErrorMessage, Loading, formatDate } from '../components/ui'
import { FilterSelect, Pagination } from '../components/ListControls'
import { useFetch } from '../hooks/useFetch'
import { useUrlParams } from '../hooks/useUrlParams'
import { listGuests } from '../services/guestsService'
import { COURSES, listMenu } from '../services/menuService'
import { getMyRsvp } from '../services/rsvpService'
import { listUsers } from '../services/usersService'
import { listTables, listVenues } from '../services/venuesService'

function PublicVenues() {
  const [params, update] = useUrlParams({ vpage: '1' })
  const { data, error, loading, reload } = useFetch(
    () => listVenues({ sort: 'booking_time', limit: 4, page: params.vpage }),
    [params.vpage],
  )
  if (error) return <ErrorMessage message={error} onRetry={reload} />
  if (!data) return <Loading />
  return (
    <section>
      <h2>Celebrations &amp; venues</h2>
      {data.items.length === 0 ? <Empty>No venues announced yet.</Empty> : (
        <div className="grid">
          {data.items.map((v) => (
            <article key={v.id} className="tile">
              <h3>{v.name}</h3>
              <p className="muted">{v.address}</p>
              <p>📅 {formatDate(v.booking_time)}</p>
            </article>
          ))}
        </div>
      )}
      {data.pages > 1 && (
        <Pagination page={data.page} pages={data.pages} total={data.total}
          onPage={(p) => update({ vpage: p })} />
      )}
      {loading && <Loading />}
    </section>
  )
}

function PublicMenu() {
  const [params, update] = useUrlParams({ course: '' })
  const { data, error, reload } = useFetch(
    () => listMenu({ course: params.course, sort: 'course', limit: 100 }),
    [params.course],
  )
  return (
    <section>
      <div className="section-head">
        <h2>Menu</h2>
        <FilterSelect label="Course" name="course" params={params} update={update}
          options={COURSES.map((c) => [c, c])} allLabel="All courses" />
      </div>
      <ErrorMessage message={error} onRetry={reload} />
      {!data ? <Loading /> : data.items.length === 0 ? <Empty>No dishes in this course.</Empty> : (
        <ul className="menu-list">
          {data.items.map((m) => (
            <li key={m.id}>
              {m.name} <Badge>{m.course}</Badge> {m.is_vegetarian && <Badge tone="green">vegetarian</Badge>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function MyRsvpStatus() {
  const { data: rsvp, error, loading, reload } = useFetch(getMyRsvp, [])
  if (loading) return <Loading />
  if (error) return <ErrorMessage message={error} onRetry={reload} />
  return (
    <section className="card wide">
      <h2>Your RSVP</h2>
      {!rsvp ? (
        <p>You have not answered yet. <Link to="/rsvp" className="button primary small">RSVP now</Link></p>
      ) : (
        <p>
          {rsvp.attending
            ? <>You are coming with a party of <strong>{rsvp.amount_of_people}</strong>. </>
            : <>You told us you cannot come. </>}
          {rsvp.attending && (rsvp.table_name
            ? <>Your table: <strong>{rsvp.table_name}</strong>. </>
            : <>The organizers will seat you soon. </>)}
          <Link to="/rsvp">Change your RSVP</Link>
        </p>
      )}
    </section>
  )
}

function OrganizerOverview() {
  const { user } = useAuth()
  const isAdmin = hasRole(user, 'admin')
  const { data, error, reload } = useFetch(async () => {
    // `limit: 1` – only the totals are needed
    const [guests, coming, unseated, freeTables, users] = await Promise.all([
      listGuests({ limit: 1 }),
      listGuests({ limit: 1, attending: true }),
      listGuests({ limit: 1, attending: true, seated: false }),
      listTables({ limit: 1, available: true }),
      isAdmin ? listUsers({ limit: 1 }) : Promise.resolve(null),
    ])
    return { guests, coming, unseated, freeTables, users }
  }, [isAdmin])

  if (error) return <ErrorMessage message={error} onRetry={reload} />
  if (!data) return <Loading />
  const stats = [
    ['RSVPs', data.guests.total, '/guests'],
    ['Coming', data.coming.total, '/guests?attending=true'],
    ['Waiting for a seat', data.unseated.total, '/guests?attending=true&seated=false'],
    ['Tables with free seats', data.freeTables.total, '/tables?available=true'],
  ]
  if (data.users) stats.push(['User accounts', data.users.total, '/admin/users'])
  return (
    <section>
      <h2>Organizer overview</h2>
      <div className="grid stats">
        {stats.map(([label, value, to]) => (
          <Link key={label} to={to} className="tile stat">
            <span className="stat-value">{value}</span>
            <span className="muted">{label}</span>
          </Link>
        ))}
      </div>
    </section>
  )
}

export default function Home() {
  const { user } = useAuth()
  return (
    <>
      <section className="hero">
        <h1>You are invited to our wedding!</h1>
        <p>Join us to celebrate. Let us know if you are coming, who you bring and what you would like to eat.</p>
        {!user && (
          <p className="row">
            <Link to="/signup" className="button primary">Create an account to RSVP</Link>
            <Link to="/login" className="button">I already have an account</Link>
          </p>
        )}
      </section>
      {user && <MyRsvpStatus />}
      {hasRole(user, 'organizer') && <OrganizerOverview />}
      <PublicVenues />
      <PublicMenu />
    </>
  )
}
