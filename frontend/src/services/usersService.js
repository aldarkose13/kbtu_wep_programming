// Admin only: user management.
import { request } from './http'

export const listUsers = (params) => request('/users/', { params })
export const setUserRole = (id, role) => request(`/users/${id}/role`, { method: 'PATCH', body: { role } })
export const deleteUser = (id) => request(`/users/${id}`, { method: 'DELETE' })
