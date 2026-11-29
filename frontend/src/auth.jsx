import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { api, clearToken, getToken, setToken, setUnauthorizedHandler } from './api'
import { ErrorMessage, Loading } from './ui'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(getToken()))
  const [error, setError] = useState('')

  const logout = useCallback(() => {
    clearToken()
    setUser(null)
    setError('')
  }, [])

  const loadUser = useCallback(async () => {
    setError('')
    setLoading(true)
    try {
      setUser(await api('/users/me'))
    } catch (e) {
      // 401 already logged us out; anything else keeps the token so we can retry
      if (e.status !== 401) setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(logout)
    if (getToken()) loadUser()
  }, [logout, loadUser])

  const login = async (username, password) => {
    clearToken()
    const { access_token } = await api('/auth/login', { method: 'POST', body: { username, password } })
    setToken(access_token)
    setUser(await api('/users/me'))
    setError('')
  }

  return (
    <AuthContext.Provider value={{ user, setUser, loading, error, loadUser, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function ProtectedRoute({ children }) {
  const { user, loading, error, loadUser } = useAuth()
  const location = useLocation()
  if (loading) return <Loading />
  if (error) return <ErrorMessage message={error} onRetry={loadUser} />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}
