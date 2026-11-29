import { useState } from 'react'
import { api, setToken } from '../api'
import { useAuth } from '../auth'
import { ErrorMessage } from '../ui'

// Shared submit handling: busy flag, error and success messages.
function useSubmit(action, successText) {
  const [state, setState] = useState({ busy: false, error: '', success: '' })
  const submit = async (event) => {
    event.preventDefault()
    setState({ busy: true, error: '', success: '' })
    try {
      await action()
      setState({ busy: false, error: '', success: successText })
    } catch (e) {
      setState({ busy: false, error: e.message, success: '' })
    }
  }
  return { ...state, submit }
}

function UsernameForm() {
  const { user, setUser } = useAuth()
  const [username, setUsername] = useState(user.username)
  const form = useSubmit(async () => {
    const updated = await api('/users/me', { method: 'PATCH', body: { username } })
    setUser(updated)
    setUsername(updated.username)
  }, 'Username updated')

  return (
    <form onSubmit={form.submit} className="card">
      <h2>Change username</h2>
      <label>New username
        <input required minLength={3} maxLength={50} value={username} onChange={(e) => setUsername(e.target.value)} />
      </label>
      <ErrorMessage message={form.error} />
      {form.success && <p className="success">{form.success}</p>}
      <button disabled={form.busy}>{form.busy ? 'Saving…' : 'Save username'}</button>
    </form>
  )
}

function PasswordForm() {
  const empty = { current_password: '', new_password: '', confirm: '' }
  const [values, setValues] = useState(empty)
  const field = (name) => ({ value: values[name], onChange: (e) => setValues({ ...values, [name]: e.target.value }) })
  const form = useSubmit(async () => {
    if (values.new_password !== values.confirm) throw new Error('New passwords do not match')
    const { access_token } = await api('/users/me/password', {
      method: 'PUT',
      body: { current_password: values.current_password, new_password: values.new_password },
    })
    setToken(access_token) // older tokens are now invalid
    setValues(empty)
  }, 'Password changed')

  return (
    <form onSubmit={form.submit} className="card">
      <h2>Change password</h2>
      <label>Current password
        <input required type="password" autoComplete="current-password" {...field('current_password')} />
      </label>
      <label>New password
        <input required type="password" minLength={8} maxLength={72} autoComplete="new-password" {...field('new_password')} />
      </label>
      <label>Repeat new password
        <input required type="password" autoComplete="new-password" {...field('confirm')} />
      </label>
      <ErrorMessage message={form.error} />
      {form.success && <p className="success">{form.success}</p>}
      <button disabled={form.busy}>{form.busy ? 'Saving…' : 'Change password'}</button>
    </form>
  )
}

export default function Profile() {
  const { user } = useAuth()
  return (
    <>
      <h1>Profile</h1>
      <dl className="card">
        <dt>User ID</dt><dd>{user.id}</dd>
        <dt>Username</dt><dd>{user.username}</dd>
        <dt>Member since</dt><dd>{new Date(user.created_at).toLocaleDateString()}</dd>
      </dl>
      <UsernameForm />
      <PasswordForm />
    </>
  )
}
