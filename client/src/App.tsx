import { useState, useEffect } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router'
import Logo from './components/Logo'
import Login from './pages/Login'
import AccountSettings from './pages/AccountSettings'
import JobListings from './pages/JobListings'
import JobListingDetail from './pages/JobListingDetail'
import Applications from './pages/Applications'

function Home() {
  return <h2>Welcome to CareerSquare</h2>
}

type User = {
  id: number
  name: string
  email: string
}

// Temporary user ID for local testing
const TEST_USER_ID = 1

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0].toUpperCase())
    .slice(0, 2)
    .join('')
}

export default function App() {
  const location = useLocation()
  const isLoginPage = location.pathname === '/login'
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [userLoading, setUserLoading] = useState(true)
  const [userError, setUserError] = useState('')

  useEffect(() => {
    async function loadUser() {
      try {
        const response = await fetch(`/api/users/${TEST_USER_ID}`)

        if (!response.ok) {
          throw new Error('Failed to load user')
        }

        const user: User = await response.json()
        setCurrentUser(user)
      } catch {
        setUserError('Unable to load account information.')
      } finally {
        setUserLoading(false)
      }
    }

    loadUser()
  }, [])
  return (
    <>
      {!isLoginPage && (
        <header className="navbar">
          <div className="navbar-inner">
            <Link to="/" className="navbar-brand" aria-label="careersquare home">
              <Logo size={26} />
            </Link>
            <nav className="navbar-links">
              <NavLink to="/applications">My Applications</NavLink>
              <NavLink to="/jobs">Job Listings</NavLink>
            </nav>
            <NavLink to="/account" className="avatar" aria-label="Account settings">
              {currentUser ? initials(currentUser.name) : '?'}
            </NavLink>
          </div>
        </header>
      )}

      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/applications" element={<Applications />} />
          <Route path="/jobs" element={<JobListings />} />
          <Route path="/jobs/:id" element={<JobListingDetail />} />
          <Route
            path="/account"
            element={
              userLoading ? (
                <p>Loading account information...</p>
              ) : currentUser ? (
                <AccountSettings user={currentUser} />
              ) : (
                <p role="alert">{userError}</p>
              )
            }
          />
          <Route path="/login" element={<Login />} />
        </Routes>
      </main>
    </>
  )
}
