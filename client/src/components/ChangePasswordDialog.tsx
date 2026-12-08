import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { AuthUser } from '../api/auth'
import { updateAccount } from '../api/users'

type Props = {
  onClose: () => void
  onSuccess: (user: AuthUser) => void
}

// Render only while open so the browser has no password fields to autofill on page load.
export default function ChangePasswordDialog({ onClose, onSuccess }: Props) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const currentRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    currentRef.current?.focus()
  }, [])

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !saving) onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose, saving])

  const canSave = Boolean(currentPassword && newPassword && confirmPassword) && !saving

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!canSave) return
    setError('')

    if (newPassword !== confirmPassword) {
      setError("New passwords don't match.")
      return
    }

    setSaving(true)
    try {
      const updated = await updateAccount({ current_password: currentPassword, password: newPassword })
      onSuccess(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change your password.')
      setSaving(false)
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) onClose()
      }}
    >
      <form
        className="card modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="change-password-title"
        onSubmit={handleSubmit}
        noValidate
      >
        <div className="modal-header">
          <h2 id="change-password-title" className="modal-title">
            Password
          </h2>
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            onClick={onClose}
            disabled={saving}
          >
            ×
          </button>
        </div>

        <div className="modal-fields">
          <label className="field">
            Current password
            <input
              ref={currentRef}
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
            />
          </label>

          <label className="field">
            New password
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
            />
          </label>

          <label className="field">
            Confirm new password
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
            />
          </label>
        </div>

        {error && (
          <p className="form-error modal-error" role="alert">
            {error}
          </p>
        )}

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={!canSave}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  )
}
