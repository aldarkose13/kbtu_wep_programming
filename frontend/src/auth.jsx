import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import * as authService from './services/authService'
import { clearToken, getToken, setToken, setUnauthorizedHandler } from './services/http'
import { ErrorMessage, Loading } from './components/ui'

const ROLE_RANK = { guest: 0, organizer: 1, admin: 2 }

/** True when `user` holds `minimum` or a higher role. */
export const hasRole = (user, minimum) => Boolean(user) && ROLE_RANK[user.role] >= ROLE_RANK[minimum]

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(getToken()))
  const [error, setError] = useState('')

  // local part of logging out; also used when the server rejects the token
  const endSession = useCallback(() => {
    clearToken()
    setUser(null)
    setError('')
  }, [])

  const loadUser = useCallback(async () => {
    setError('')
    setLoading(true)
    try {
      setUser(await authService.getMe())
    } catch (e) {
      // 401 already ended the session; anything else keeps the token so we can retry
      if (e.status !== 401) setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(endSession)
    if (getToken()) loadUser()
  }, [endSession, loadUser])

  const login = async (username, password) => {
    clearToken()
    const { access_token } = await authService.login(username, password)
    setToken(access_token)
    setUser(await authService.getMe())
    setError('')
  }

  const logout = async () => {
    try {
      await authService.logout() // revoke the token on the server
    } catch {
      // already invalid or server unreachable: forgetting it locally is enough
    }
    endSession()
  }

  return (
    <AuthContext.Provider value={{ user, setUser, loading, error, loadUser, login, logout, endSession }}>
      {children}
    </AuthContext.Provider>
  )
}

/** Renders `children` only for logged-in users holding at least `role`. */
export function ProtectedRoute({ children, role = 'guest' }) {
  const { user, loading, error, loadUser } = useAuth()
  const location = useLocation()
  if (loading) return <Loading />
  if (error) return <ErrorMessage message={error} onRetry={loadUser} />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (!hasRole(user, role)) {
    return (
      <div className="card">
        <h1>Not allowed</h1>
        <p>This page needs the <strong>{role}</strong> role; your account is a <strong>{user.role}</strong>.</p>
        <Link to="/">Back to the home page</Link>
      </div>
    )
  }
  return children
}
