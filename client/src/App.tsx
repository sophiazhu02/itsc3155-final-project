import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router'
import { useAuth } from './auth/useAuth'
import Logo from './components/Logo'
import Login from './pages/Login'
import AccountSettings from './pages/AccountSettings'
import JobListings from './pages/JobListings'
import JobListingDetail from './pages/JobListingDetail'
import Applications from './pages/Applications'
import Resumes from './pages/Resumes'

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
  const isLoginPage =
    location.pathname === '/login' ||
    location.pathname === '/'
  const { user: currentUser, loading: userLoading } = useAuth()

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
              <NavLink to="/resumes">My Resumes</NavLink>
              <NavLink to="/jobs">Job Listings</NavLink>
            </nav>
            {userLoading ? (
              <span className="avatar" aria-label="Loading account">…</span>
            ) : currentUser ? (
              <NavLink to="/account" className="avatar" aria-label="Account settings">
                {initials(currentUser.name)}
              </NavLink>
            ) : (
              <NavLink to="/login" className="btn btn-secondary btn-small">
                Log in
              </NavLink>
            )}
          </div>
        </header>
      )}

      <main>
        <Routes>
          <Route
            path="/"
            element={
              userLoading ? (
                <p className="page">Loading...</p>
              ) : (
                <Navigate
                  to={currentUser ? '/applications' : '/login'}
                  replace
                />
              )
            }
          />
          <Route
            path="/applications"
            element={
              userLoading ? (
                <p className="page">Loading account information...</p>
              ) : currentUser ? (
                <Applications />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          <Route
            path="/resumes"
            element={
              userLoading ? (
                <p className="page">Loading account information...</p>
              ) : currentUser ? (
                <Resumes />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          <Route path="/jobs" element={<JobListings />} />
          <Route path="/jobs/:id" element={<JobListingDetail />} />
          <Route
            path="/account"
            element={
              userLoading ? (
                <p className="page">Loading account information...</p>
              ) : currentUser ? (
                <AccountSettings user={currentUser} />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          <Route
            path="/login"
            element={
              !userLoading && currentUser ? (
                <Navigate to="/jobs" replace />
              ) : (
                <Login />
              )
            }
          />
        </Routes>
      </main>
    </>
  )
}
