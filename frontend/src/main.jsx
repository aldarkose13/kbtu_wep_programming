import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import { AuthProvider, ProtectedRoute, hasRole, useAuth } from './auth'
import { RoleBadge } from './components/ui'
import Home from './pages/Home'
import Login from './pages/Login'
import Signup from './pages/Signup'
import Profile from './pages/Profile'
import MyRsvp from './pages/MyRsvp'
import Guests from './pages/Guests'
import GuestEdit from './pages/GuestEdit'
import Contacts from './pages/Contacts'
import Venues from './pages/Venues'
import VenueDetail from './pages/VenueDetail'
import Tables from './pages/Tables'
import TableDetail from './pages/TableDetail'
import Menu from './pages/Menu'
import AdminUsers from './pages/AdminUsers'
import './styles.css'

function Nav() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const signOut = async () => {
    await logout()
    navigate('/')
  }
  return (
    <header>
      <nav aria-label="Main">
        <Link to="/" className="brand">💍 Wedding RSVP</Link>
        <NavLink to="/" end>Home</NavLink>
        {user && <NavLink to="/rsvp">My RSVP</NavLink>}
        {hasRole(user, 'organizer') && (
          <>
            <NavLink to="/guests">Guests</NavLink>
            <NavLink to="/contacts">Contacts</NavLink>
            <NavLink to="/venues">Venues</NavLink>
            <NavLink to="/tables">Tables</NavLink>
            <NavLink to="/menu">Menu</NavLink>
          </>
        )}
        {hasRole(user, 'admin') && <NavLink to="/admin/users">Users</NavLink>}
        <span className="spacer" />
        {user ? (
          <>
            <NavLink to="/profile">{user.username}</NavLink>
            <RoleBadge role={user.role} />
            <button type="button" className="small" onClick={signOut}>Log out</button>
          </>
        ) : (
          <>
            <NavLink to="/login">Log in</NavLink>
            <NavLink to="/signup" className="button primary small">Sign up</NavLink>
          </>
        )}
      </nav>
    </header>
  )
}

const organizer = (page) => <ProtectedRoute role="organizer">{page}</ProtectedRoute>

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Nav />
        <main>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
            <Route path="/rsvp" element={<ProtectedRoute><MyRsvp /></ProtectedRoute>} />
            <Route path="/guests" element={organizer(<Guests />)} />
            <Route path="/guests/new" element={organizer(<GuestEdit />)} />
            <Route path="/guests/:id" element={organizer(<GuestEdit />)} />
            <Route path="/contacts" element={organizer(<Contacts />)} />
            <Route path="/venues" element={organizer(<Venues />)} />
            <Route path="/venues/:id" element={organizer(<VenueDetail />)} />
            <Route path="/tables" element={organizer(<Tables />)} />
            <Route path="/tables/:id" element={organizer(<TableDetail />)} />
            <Route path="/menu" element={organizer(<Menu />)} />
            <Route path="/admin/users" element={<ProtectedRoute role="admin"><AdminUsers /></ProtectedRoute>} />
            <Route path="*" element={<div className="card"><h1>Page not found</h1><Link to="/">Go home</Link></div>} />
          </Routes>
        </main>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
