import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import type { AuthUser } from '../api/auth'
import { deleteAccount, updateAccount, type AccountChanges } from '../api/users'
import { useAuth } from '../auth/useAuth'

type Props = {
  user: AuthUser
}

// Matches the backend rule in src/routes/users.ts
const MIN_PASSWORD_LENGTH = 8

export default function AccountSettings({ user }: Props) {
  const navigate = useNavigate()
  const { logout, setUser } = useAuth()
  const [name, setName] = useState(user.name)
  const [email, setEmail] = useState(user.email)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setMessage('')
    setError('')

    const trimmedName = name.trim()
    const trimmedEmail = email.trim()
    if (!trimmedName || !trimmedEmail) {
      setError('Name and email are required.')
      return
    }

    const changes: AccountChanges = {}
    if (trimmedName !== user.name) changes.name = trimmedName
    if (trimmedEmail.toLowerCase() !== user.email) changes.email = trimmedEmail

    const changingPassword =
      user.has_password && Boolean(currentPassword || newPassword || confirmPassword)
    if (changingPassword) {
      if (!currentPassword) {
        setError('Enter your current password to change it.')
        return
      }
      if (newPassword.length < MIN_PASSWORD_LENGTH) {
        setError(`New password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
        return
      }
      if (newPassword !== confirmPassword) {
        setError('New passwords do not match.')
        return
      }
      changes.password = newPassword
      changes.current_password = currentPassword
    }

    if (Object.keys(changes).length === 0) {
      setMessage('No changes to save.')
      return
    }

    setSaving(true)
    try {
      const updated = await updateAccount(changes)
      setUser(updated)
      setName(updated.name)
      setEmail(updated.email)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setMessage('Changes saved')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your changes.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    setDeleting(true)
    setDeleteError('')
    try {
      await deleteAccount()
      navigate('/login', { replace: true })
      setUser(null)
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Could not delete your account.')
      setDeleting(false)
    }
  }

  async function handleLogout() {
    try {
      await logout()
      navigate('/login')
    } catch {
      setError('Unable to log out. Please try again.')
    }
  }

  return (
    <div className="page page-narrow">
      <div className="page-header">
        <h1 className="page-title">Account settings</h1>
        <button type="button" className="btn btn-secondary" onClick={handleLogout}>
          Log out
        </button>
      </div>

      <form className="card" onSubmit={handleSave} noValidate>
        <div className="form-grid">
          <label className="field">
            Name
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
            />
          </label>

          <label className="field">
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </label>

          {user.has_password ? (
            <>
              <label className="field">
                Current password
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                />
                <span className="field-hint">Only needed to change your password</span>
              </label>

              <label className="field">
                New password
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                />
                <span className="field-hint">Leave blank to keep your current password</span>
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
            </>
          ) : (
            <p className="field-hint">You sign in with GitHub, so there is no password to change.</p>
          )}
        </div>

        <div className="card-footer">
          <p className={error ? 'form-error' : 'form-success'} role="status">
            {error || message}
          </p>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>

      <section className="card card-danger">
        <div>
          <h2 className="danger-title">Delete account</h2>
          {confirmingDelete ? (
            <p className="form-error" role="alert">
              This permanently deletes your account, your tracked applications and your
              resumes. Your posts and comments will stay, shown as 'Deleted user.'
            </p>
          ) : (
            <p className="danger-text">
              Permanently deletes your account, tracked applications and resumes.
            </p>
          )}
          {deleteError && <p className="form-error" role="alert">{deleteError}</p>}
        </div>

        {confirmingDelete ? (
          <div className="danger-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setConfirmingDelete(false)
                setDeleteError('')
              }}
              disabled={deleting}
            >
              Cancel
            </button>
            <button type="button" className="btn btn-danger" onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Deleting…' : 'Yes, delete my account'}
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn-danger" onClick={() => setConfirmingDelete(true)}>
            Delete account
          </button>
        )}
      </section>
    </div>
  )
}
