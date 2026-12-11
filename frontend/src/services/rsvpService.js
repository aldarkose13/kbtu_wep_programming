// The logged-in user's own RSVP.
import { request } from './http'

/** Resolves to the RSVP, or null when the user has not RSVPed yet. */
export async function getMyRsvp() {
  try {
    return await request('/rsvp')
  } catch (e) {
    if (e.status === 404) return null
    throw e
  }
}

export const saveMyRsvp = (rsvp) => request('/rsvp', { method: 'PUT', body: rsvp })
export const cancelMyRsvp = () => request('/rsvp', { method: 'DELETE' })
