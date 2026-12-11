// Venues and tables. Reading is public; writing needs the organizer role.
import { request } from './http'

export const listVenues = (params) => request('/venues/', { params })
export const getVenue = (id) => request(`/venues/${id}`)
export const listVenueTables = (id) => request(`/venues/${id}/tables`)
export const createVenue = (venue) => request('/venues/', { method: 'POST', body: venue })
export const updateVenue = (id, changes) => request(`/venues/${id}`, { method: 'PATCH', body: changes })
export const deleteVenue = (id) => request(`/venues/${id}`, { method: 'DELETE' })

export const listTables = (params) => request('/tables/', { params })
export const getTable = (id) => request(`/tables/${id}`)
export const listTableGuests = (id) => request(`/tables/${id}/registrations`)
export const createTable = (table) => request('/tables/', { method: 'POST', body: table })
export const updateTable = (id, changes) => request(`/tables/${id}`, { method: 'PATCH', body: changes })
export const deleteTable = (id) => request(`/tables/${id}`, { method: 'DELETE' })
