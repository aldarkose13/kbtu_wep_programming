import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import { ErrorMessage } from '../ui'

export default function Signup() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ username: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const field = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) })

  const submit = async (event) => {
    event.preventDefault()
    if (form.password !== form.confirm) return setError('Passwords do not match')
    setError('')
    setBusy(true)
    try {
      const user = await api('/auth/signup', {
        method: 'POST',
        body: { username: form.username, password: form.password },
      })
      navigate('/login', { state: { username: user.username } })
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card">
      <h1>Sign up</h1>
      <label>Username (letters, digits, dot, dash, underscore)
        <input required minLength={3} maxLength={50} autoComplete="username" {...field('username')} />
      </label>
      <label>Password (at least 8 characters)
        <input required type="password" minLength={8} maxLength={72} autoComplete="new-password" {...field('password')} />
      </label>
      <label>Repeat password
        <input required type="password" autoComplete="new-password" {...field('confirm')} />
      </label>
      <ErrorMessage message={error} />
      <button disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
    </form>
  )
}
