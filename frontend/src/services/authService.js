import { request } from './http'

export const signup = (username, password) =>
  request('/auth/signup', { method: 'POST', body: { username, password } })

export const login = (username, password) =>
  request('/auth/login', { method: 'POST', body: { username, password } })

export const logout = () => request('/auth/logout', { method: 'POST' })

export const getMe = () => request('/users/me')

export const updateUsername = (username) => request('/users/me', { method: 'PATCH', body: { username } })

export const changePassword = (currentPassword, newPassword) =>
  request('/users/me/password', {
    method: 'PUT',
    body: { current_password: currentPassword, new_password: newPassword },
  })

export const deleteAccount = () => request('/users/me', { method: 'DELETE' })
