// The wedding menu. Reading is public; writing needs the organizer role.
import { request } from './http'

export const COURSES = ['starter', 'main', 'dessert', 'drink']

export const listMenu = (params) => request('/menu-items/', { params })
export const createMenuItem = (item) => request('/menu-items/', { method: 'POST', body: item })
export const updateMenuItem = (id, item) => request(`/menu-items/${id}`, { method: 'PUT', body: item })
export const patchMenuItem = (id, changes) => request(`/menu-items/${id}`, { method: 'PATCH', body: changes })
export const deleteMenuItem = (id) => request(`/menu-items/${id}`, { method: 'DELETE' })

/** Every dish (the API pages at most 100 per request). */
export const listAllMenu = () => listMenu({ limit: 100, sort: 'course' }).then((page) => page.items)
