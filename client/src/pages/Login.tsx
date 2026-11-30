
import { useState, type FormEvent } from 'react'
import Logo from '../components/Logo'

export default function Login() {
  const [isSignup, setIsSignup] = useState(false)
  const [message, setMessage] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setMessage('')

    if (!isSignup) {
      setMessage('Login is not available yet.')
      return
    }

    setSubmitting(true)

    try {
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
          <Logo variant="dark" size={30} />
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
          <p>{isSignup ? 'Get started with CareerSquare.' : 'Log in to see your applications.'}</p>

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
