import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { AuthUser } from '../api/auth'
import { deleteAccount } from '../api/users'

type Props = {
  user: AuthUser
  onClose: () => void
  onDeleted: () => void
}

// Render only while open, like ChangePasswordDialog.
export default function DeleteAccountDialog({ user, onClose, onDeleted }: Props) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [understood, setUnderstood] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const emailRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    emailRef.current?.focus()
  }, [])

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !deleting) onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose, deleting])

  const emailMatches = email.trim().toLowerCase() === user.email.trim().toLowerCase()
  const canDelete =
    emailMatches && (!user.has_password || Boolean(password)) && understood && !deleting

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!canDelete) return
    setError('')
    setDeleting(true)
    try {
      await deleteAccount(user.has_password ? password : undefined)
      onDeleted()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete your account.')
      setDeleting(false)
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !deleting) onClose()
      }}
    >
      <form
        className="card modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-account-title"
        onSubmit={handleSubmit}
        noValidate
      >
        <div className="modal-header">
          <h2 id="delete-account-title" className="modal-title">
            Delete account
          </h2>
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            onClick={onClose}
            disabled={deleting}
          >
            ×
          </button>
        </div>

        <p className="modal-lead">We're sorry to see you go.</p>
        <p className="modal-text">
          Deleting your account permanently removes your account, your tracked applications and
          your resumes. Your posts and comments stay on their job listings, shown as "Deleted
          user." Delete any you don't want to keep before you continue.
        </p>

        <div className="modal-fields">
          <label className="field">
            Type your email to confirm
            <input
              ref={emailRef}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="off"
            />
          </label>

          {user.has_password && (
            <label className="field">
              Password
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </label>
          )}

          <label className="modal-checkbox">
            <input
              type="checkbox"
              checked={understood}
              onChange={(e) => setUnderstood(e.target.checked)}
            />
            I understand that deleted accounts can't be recovered.
          </label>
        </div>

        {error && (
          <p className="form-error modal-error" role="alert">
            {error}
          </p>
        )}

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={deleting}>
            Cancel
          </button>
          <button type="submit" className="btn btn-danger" disabled={!canDelete}>
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </form>
    </div>
  )
}
