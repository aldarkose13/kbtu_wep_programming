import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { ErrorMessage, RoleBadge, Success } from '../components/ui'
import { changePassword, deleteAccount, updateUsername } from '../services/authService'
import { setToken } from '../services/http'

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
    const updated = await updateUsername(username)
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
      <Success message={form.success} />
      <button className="primary" disabled={form.busy}>{form.busy ? 'Saving…' : 'Save username'}</button>
    </form>
  )
}

function PasswordForm() {
  const empty = { current_password: '', new_password: '', confirm: '' }
  const [values, setValues] = useState(empty)
  const field = (name) => ({ value: values[name], onChange: (e) => setValues({ ...values, [name]: e.target.value }) })
  const form = useSubmit(async () => {
    if (values.new_password !== values.confirm) throw new Error('New passwords do not match')
    const { access_token } = await changePassword(values.current_password, values.new_password)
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
      <Success message={form.success} />
      <button className="primary" disabled={form.busy}>{form.busy ? 'Saving…' : 'Change password'}</button>
    </form>
  )
}

function DeleteAccount() {
  const { endSession } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const remove = async () => {
    if (!window.confirm('Delete your account? Your RSVP is deleted with it. This cannot be undone.')) return
    setBusy(true)
    setError('')
    try {
      await deleteAccount()
      endSession()
      navigate('/')
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <section className="card danger-zone">
      <h2>Delete account</h2>
      <p className="muted">Removes your account and your RSVP.</p>
      <ErrorMessage message={error} />
      <button type="button" className="danger" disabled={busy} onClick={remove}>
        {busy ? 'Deleting…' : 'Delete my account'}
      </button>
    </section>
  )
}

const ROLE_TEXT = {
  guest: 'You can RSVP and change your own answer.',
  organizer: 'You manage the wedding: guests, seating, venues, tables and the menu.',
  admin: 'You can do everything an organizer can, and manage user accounts and roles.',
}

export default function Profile() {
  const { user } = useAuth()
  return (
    <>
      <h1>Profile</h1>
      <dl className="card details">
        <dt>Username</dt><dd>{user.username}</dd>
        <dt>Role</dt><dd><RoleBadge role={user.role} /> <span className="muted">{ROLE_TEXT[user.role]}</span></dd>
        <dt>Member since</dt><dd>{new Date(user.created_at).toLocaleDateString()}</dd>
      </dl>
      <div className="columns">
        <UsernameForm />
        <PasswordForm />
      </div>
      <DeleteAccount />
    </>
  )
}
