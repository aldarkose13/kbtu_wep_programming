// Single place for HTTP calls: adds the JWT, turns failures into readable errors
// and ends the session when the server rejects the token.

const TOKEN_KEY = 'wedding_token'
let onUnauthorized = () => {}

export const setUnauthorizedHandler = (handler) => { onUnauthorized = handler }

function isExpired(token) {
  try {
    const body = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(body)).exp * 1000 <= Date.now()
  } catch {
    return true
  }
}

export function getToken() {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token && isExpired(token)) {
    localStorage.removeItem(TOKEN_KEY)
    return null
  }
  return token
}

export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token)
export const clearToken = () => localStorage.removeItem(TOKEN_KEY)

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function describe(detail) {
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    // FastAPI validation errors
    return detail.map((e) => `${e.loc.filter((p) => p !== 'body').join('.') || 'input'}: ${e.msg}`).join('; ')
  }
  return null
}

export async function api(path, { method = 'GET', body } = {}) {
  // an expired token is still sent, so the server's 401 logs the user out
  const sent = localStorage.getItem(TOKEN_KEY)
  const headers = {}
  if (sent) headers.Authorization = `Bearer ${sent}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection.')
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null)
  if (!response.ok) {
    // a 401 on a request that carried a token means the session is over
    if (response.status === 401 && sent) onUnauthorized()
    throw new ApiError(response.status, describe(data?.detail) ?? `Request failed (${response.status})`)
  }
  return data
}
