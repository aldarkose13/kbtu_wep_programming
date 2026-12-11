// Organizers: every RSVP (registration), its seat, dishes and contact details.
import { request } from './http'

export const listGuests = (params) => request('/registration/', { params })
export const getGuest = (id) => request(`/registration/${id}`)
export const createGuest = (guest) => request('/registration/', { method: 'POST', body: guest })
export const updateGuest = (id, guest) => request(`/registration/${id}`, { method: 'PUT', body: guest })
export const deleteGuest = (id) => request(`/registration/${id}`, { method: 'DELETE' })

export const setGuestDishes = (id, menuItemIds) =>
  request(`/registration/${id}/menu-items`, { method: 'PUT', body: { menu_item_ids: menuItemIds } })

/** `tableId` null un-seats the guest. */
export const seatGuest = (id, tableId) =>
  request(`/registration/${id}/table`, { method: 'PATCH', body: { table_id: tableId } })

export const listContacts = (params) => request('/contacts/', { params })
export const createContact = (contact) => request('/contacts/', { method: 'POST', body: contact })
export const updateContact = (id, contact) => request(`/contacts/${id}`, { method: 'PUT', body: contact })
export const deleteContact = (id) => request(`/contacts/${id}`, { method: 'DELETE' })
