import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'
import { ErrorMessage, Loading } from '../ui'

// Public page: uses only the endpoints that need no token.
export default function Home() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setError('')
    try {
      const [venues, menu] = await Promise.all([api('/venues/'), api('/menu-items/')])
      setData({ venues, menu })
    } catch (e) {
      setError(e.message)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (error) return <ErrorMessage message={error} onRetry={load} />
  if (!data) return <Loading />
  return (
    <>
      <h1>Wedding RSVP</h1>
      <h2>Venues</h2>
      <ul>
        {data.venues.map((v) => (
          <li key={v.id}><strong>{v.name}</strong>, {v.address} ({new Date(v.booking_time).toLocaleString()})</li>
        ))}
      </ul>
      <h2>Menu</h2>
      <ul>
        {data.menu.map((m) => (
          <li key={m.id}>{m.name} <span className="muted">({m.course}{m.is_vegetarian ? ', vegetarian' : ''})</span></li>
        ))}
      </ul>
    </>
  )
}
