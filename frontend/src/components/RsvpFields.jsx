// Form fields of an RSVP: who, whether they come, party size, dishes and contact details.
// Used by a guest's own RSVP page and by organizers editing any guest.

export const EMPTY_RSVP = {
  name: '', surname: '', attending: true, amount_of_people: 1, menu: [], phone: '', email: '', notes: '',
}

export const rsvpToForm = (rsvp) => ({
  name: rsvp.name,
  surname: rsvp.surname,
  attending: rsvp.attending,
  amount_of_people: rsvp.amount_of_people || 1,
  menu: rsvp.menu_item_ids,
  phone: rsvp.contact?.phone ?? '',
  email: rsvp.contact?.email ?? '',
  notes: rsvp.contact?.notes ?? '',
})

/** The registration part of the form, as the API expects it. */
export const formToDetails = (form) => ({
  name: form.name.trim(),
  surname: form.surname.trim(),
  attending: form.attending,
  amount_of_people: form.attending ? Number(form.amount_of_people) : 0,
})

/** The contact part, or null when no phone number was given. */
export const formToContact = (form) =>
  form.phone.trim()
    ? { phone: form.phone.trim(), email: form.email.trim() || null, notes: form.notes.trim() || null }
    : null

export function RsvpFields({ form, setForm, menu }) {
  const field = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) })
  const toggleDish = (id) =>
    setForm({ ...form, menu: form.menu.includes(id) ? form.menu.filter((x) => x !== id) : [...form.menu, id] })

  return (
    <>
      <div className="columns">
        <label>Name<input required maxLength={100} autoComplete="given-name" {...field('name')} /></label>
        <label>Surname<input required maxLength={100} autoComplete="family-name" {...field('surname')} /></label>
      </div>
      <fieldset>
        <legend>Will you attend?</legend>
        <label className="inline">
          <input type="radio" name="attending" checked={form.attending}
            onChange={() => setForm({ ...form, attending: true })} />
          Yes, coming
        </label>
        <label className="inline">
          <input type="radio" name="attending" checked={!form.attending}
            onChange={() => setForm({ ...form, attending: false })} />
          Sorry, cannot come
        </label>
      </fieldset>
      {form.attending && (
        <>
          <label>Party size (including you)
            <input required type="number" min={1} max={10} {...field('amount_of_people')} />
          </label>
          <fieldset>
            <legend>Dishes</legend>
            {menu.length === 0 && <p className="muted">The menu is not ready yet.</p>}
            <div className="dish-grid">
              {menu.map((item) => (
                <label key={item.id} className="inline">
                  <input type="checkbox" checked={form.menu.includes(item.id)} onChange={() => toggleDish(item.id)} />
                  {item.name} <span className="muted">({item.course}{item.is_vegetarian ? ', veg' : ''})</span>
                </label>
              ))}
            </div>
          </fieldset>
        </>
      )}
      <fieldset>
        <legend>Contact details</legend>
        <label>Phone (leave empty for no contact details)
          <input type="tel" maxLength={30} autoComplete="tel" {...field('phone')} />
        </label>
        {form.phone && (
          <>
            <label>Email<input type="email" maxLength={254} autoComplete="email" {...field('email')} /></label>
            <label>Notes (allergies, accessibility…)<input maxLength={500} {...field('notes')} /></label>
          </>
        )}
      </fieldset>
    </>
  )
}
