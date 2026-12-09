import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { loginWithPassword } from '../api/auth'
import { useAuth } from '../auth/useAuth'
import Logo from '../components/Logo'

const OAUTH_ERRORS: Record<string, string> = {
  github_cancelled: 'GitHub sign-in was cancelled.',
  github_state_mismatch: 'GitHub sign-in session expired. Please try again.',
  github_email_required: 'Your GitHub account needs a verified email address.',
  github_failed: 'Could not sign in with GitHub. Please try again.',
  github_email_taken: 'An account with this email already exists. Sign in using your original login method.',
}

export default function Login() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { setUser } = useAuth()

  const oauthError = searchParams.get('error')
  const [isSignup, setIsSignup] = useState(false)
  const [message, setMessage] = useState(
    oauthError ? (OAUTH_ERRORS[oauthError] ?? 'GitHub sign-in failed.') : '',
  )
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setMessage('')
    setSubmitting(true)

    try {
      if (!isSignup) {
        const user = await loginWithPassword(email.trim(), password)
        setUser(user)
        navigate('/jobs')
        return
      }

      const response = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Unable to create account.')
      }

      setIsSignup(false)
      setName('')
      setPassword('')
      setMessage('Account created successfully. You can now log in.')
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Something went wrong. Please try again.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-left">
        <h2 className="brand">
          <Logo size={30} />
        </h2>

        <h1>
          Track every application.
          <br />
          Hear from everyone
          <br />
          applying with you.
        </h1>

        <p>
          Keep your statuses, notes and resumes in one place,
          and see what other applicants are saying about the
          same job listing.
        </p>

        <ul className="auth-preview" aria-hidden="true">
          <li>
            <div>
              <strong>Software Engineer Intern</strong>
              <span>Northline Bank</span>
            </div>
            <span className="status-badge status-interviewing">Interviewing</span>
          </li>
          <li>
            <div>
              <strong>Data Analyst Intern</strong>
              <span>Piedmont Health</span>
            </div>
            <span className="status-badge status-applied">Applied</span>
          </li>
          <li>
            <div>
              <strong>Frontend Developer Intern</strong>
              <span>Ardent Software</span>
            </div>
            <span className="status-badge status-offer">Offer</span>
          </li>
        </ul>
      </section>

      <section className="auth-right">
        <div className="auth-form">
          <div className="auth-tabs">
            <button
              className={!isSignup ? 'active' : ''}
              onClick={() => { setIsSignup(false); setMessage('') }}
              type="button"
            >
              Log in
            </button>
            <button
              className={isSignup ? 'active' : ''}
              onClick={() => { setIsSignup(true); setMessage('') }}
              type="button"
            >
              Sign up
            </button>
          </div>

          <h2>{isSignup ? 'Create an account' : 'Welcome back'}</h2>
          <p>{isSignup ? 'Get started with InTheLoop.' : 'Log in to see your applications.'}</p>

          <a href="/api/auth/github" className="github-btn">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
            </svg>
            Continue with GitHub
          </a>

          <div className="auth-divider"><span>or</span></div>

          <form onSubmit={handleSubmit}>
            {isSignup && (
              <label>
                Name
                <input
                  type="text"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  required
                />
              </label>
            )}

            <label>
              Email
              <input
                type="email"
                placeholder="you@charlotte.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </label>

            <label>
              Password
              <input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                minLength={isSignup ? 8 : undefined}
                required
              />
            </label>

          <button
            className="submit-btn"
            type="submit"
            disabled={submitting}
          >
            {submitting
              ? 'Please wait...'
              : isSignup
                ? 'Sign up'
                : 'Log in'}
          </button>
          </form>

          {message && <p role="status">{message}</p>}
        </div>
      </section>
    </div>
  )
}
