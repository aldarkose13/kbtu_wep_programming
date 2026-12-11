import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../auth'
import { ErrorMessage } from '../components/ui'

export default function Login() {
  const { user, login } = useAuth()
  const location = useLocation()
  const [form, setForm] = useState({ username: location.state?.username ?? '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={location.state?.from ?? '/'} replace />

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await login(form.username, form.password)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card">
      <h1>Log in</h1>
      {location.state?.username && <p className="success">Account created. Log in to continue.</p>}
      <label>Username
        <input required autoComplete="username" value={form.username}
          onChange={(e) => setForm({ ...form, username: e.target.value })} />
      </label>
      <label>Password
        <input required type="password" autoComplete="current-password" value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })} />
      </label>
      <ErrorMessage message={error} />
      <button disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      <p>No account? <Link to="/signup">Sign up</Link></p>
    </form>
  )
}
