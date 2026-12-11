// Organizers: add a guest (/guests/new) or edit one (/guests/:id).
// Saves the RSVP, then the dish selection (many-to-many), then the contact details (one-to-one).
import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ErrorMessage, Loading } from '../components/ui'
import { EMPTY_RSVP, RsvpFields, formToContact, formToDetails, rsvpToForm } from '../components/RsvpFields'
import { useFetch } from '../hooks/useFetch'
import {
  createContact, createGuest, deleteContact, getGuest, setGuestDishes, updateContact, updateGuest,
} from '../services/guestsService'
import { listAllMenu } from '../services/menuService'

function GuestForm({ guest, menu, backTo }) {
  const navigate = useNavigate()
  const [form, setForm] = useState(guest ? rsvpToForm(guest) : EMPTY_RSVP)
  const [saved, setSaved] = useState(guest) // set once the RSVP exists on the server
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    let current = saved
    try {
      const details = formToDetails(form)
      current = current ? await updateGuest(current.id, details) : await createGuest(details)
      setSaved(current) // a retry after a later failure must not create a duplicate
      await setGuestDishes(current.id, form.attending ? form.menu : [])
      const contact = formToContact(form)
      if (contact) {
        const body = { registration_id: current.id, ...contact }
        await (current.contact ? updateContact(current.contact.id, body) : createContact(body))
      } else if (current.contact) {
        await deleteContact(current.contact.id)
      }
      navigate(backTo)
    } catch (e) {
      setError(current ? `RSVP saved, but not everything else: ${e.message}` : e.message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card wide">
      <RsvpFields form={form} setForm={setForm} menu={menu} />
      <ErrorMessage message={error} />
      <div className="row">
        <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        <Link to={backTo} className="button">Cancel</Link>
      </div>
    </form>
  )
}

export default function GuestEdit() {
  const { id } = useParams()
  const location = useLocation()
  const backTo = location.state?.back ?? '/guests'
  const { data, error, reload } = useFetch(async () => {
    const [guest, menu] = await Promise.all([id ? getGuest(id) : null, listAllMenu()])
    return { guest, menu }
  }, [id])

  if (error) return <ErrorMessage message={error} onRetry={reload} />
  if (!data) return <Loading />
  return (
    <>
      <p><Link to={backTo}>‹ Back to guests</Link></p>
      <h1>{data.guest ? `Edit ${data.guest.name} ${data.guest.surname}` : 'Add guest'}</h1>
      {data.guest?.user_id && (
        <p className="muted">This guest RSVPed with their own account; they can see your changes.</p>
      )}
      <GuestForm guest={data.guest} menu={data.menu} backTo={backTo} />
    </>
  )
}
