// The logged-in user's own RSVP: create, change or cancel it.
// This is everything a guest account can change; seating is up to the organizers.
import { useState } from 'react'
import { Badge, ErrorMessage, Loading, Success } from '../components/ui'
import { EMPTY_RSVP, RsvpFields, formToContact, formToDetails, rsvpToForm } from '../components/RsvpFields'
import { useFetch } from '../hooks/useFetch'
import { listAllMenu } from '../services/menuService'
import { cancelMyRsvp, getMyRsvp, saveMyRsvp } from '../services/rsvpService'

function RsvpForm({ rsvp, menu, onChange }) {
  const [form, setForm] = useState(rsvp ? rsvpToForm(rsvp) : EMPTY_RSVP)
  const [status, setStatus] = useState({ busy: false, error: '', success: '' })

  const submit = async (event) => {
    event.preventDefault()
    setStatus({ busy: true, error: '', success: '' })
    try {
      const saved = await saveMyRsvp({
        ...formToDetails(form),
        menu_item_ids: form.attending ? form.menu : [],
        contact: formToContact(form),
      })
      onChange(saved)
      setStatus({ busy: false, error: '', success: rsvp ? 'Your RSVP was updated.' : 'Thank you! Your RSVP was sent.' })
    } catch (e) {
      setStatus({ busy: false, error: e.message, success: '' })
    }
  }

  const cancel = async () => {
    if (!window.confirm('Withdraw your RSVP completely?')) return
    setStatus({ busy: true, error: '', success: '' })
    try {
      await cancelMyRsvp()
      setForm(EMPTY_RSVP)
      onChange(null)
      setStatus({ busy: false, error: '', success: 'Your RSVP was withdrawn.' })
    } catch (e) {
      setStatus({ busy: false, error: e.message, success: '' })
    }
  }

  return (
    <form onSubmit={submit} className="card wide">
      <RsvpFields form={form} setForm={setForm} menu={menu} />
      <ErrorMessage message={status.error} />
      <Success message={status.success} />
      <div className="row">
        <button className="primary" disabled={status.busy}>
          {status.busy ? 'Saving…' : rsvp ? 'Update my RSVP' : 'Send my RSVP'}
        </button>
        {rsvp && (
          <button type="button" className="danger" disabled={status.busy} onClick={cancel}>Withdraw RSVP</button>
        )}
      </div>
    </form>
  )
}

export default function MyRsvp() {
  const { data, error, reload, setData } = useRsvpData()
  if (error) return <ErrorMessage message={error} onRetry={reload} />
  if (!data) return <Loading />
  const { rsvp, menu } = data

  return (
    <>
      <h1>My RSVP</h1>
      {rsvp && (
        <p>
          Status: {rsvp.attending ? <Badge tone="green">coming</Badge> : <Badge tone="red">not coming</Badge>}{' '}
          {rsvp.attending && (rsvp.table_name
            ? <>· Your table: <strong>{rsvp.table_name}</strong></>
            : <span className="muted">· The organizers will assign your table.</span>)}
        </p>
      )}
      <RsvpForm rsvp={rsvp} menu={menu} onChange={(next) => setData({ rsvp: next, menu })} />
    </>
  )
}

function useRsvpData() {
  const [override, setOverride] = useState(null)
  const result = useFetch(async () => {
    const [rsvp, menu] = await Promise.all([getMyRsvp(), listAllMenu()])
    setOverride(null)
    return { rsvp, menu }
  }, [])
  return { ...result, data: override ?? result.data, setData: setOverride }
}
