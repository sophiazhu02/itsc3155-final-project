import { useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import type { AuthUser } from '../api/auth'
import { updateAccount, type AccountChanges } from '../api/users'
import { useAuth } from '../auth/useAuth'
import ChangePasswordDialog from '../components/ChangePasswordDialog'
import DeleteAccountDialog from '../components/DeleteAccountDialog'

type Props = {
  user: AuthUser
}

export default function AccountSettings({ user }: Props) {
  const navigate = useNavigate()
  const { logout, setUser } = useAuth()
  const [name, setName] = useState(user.name)
  const [email, setEmail] = useState(user.email)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)
  const changePasswordButton = useRef<HTMLButtonElement>(null)

  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const deleteButton = useRef<HTMLButtonElement>(null)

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
      setMessage('Changes saved')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your changes.')
    } finally {
      setSaving(false)
    }
  }

  function closePasswordDialog() {
    setChangingPassword(false)
    changePasswordButton.current?.focus()
  }

  function handlePasswordChanged(updated: AuthUser) {
    setUser(updated)
    closePasswordDialog()
    setError('')
    setMessage('Password updated')
  }

  function closeDeleteDialog() {
    setConfirmingDelete(false)
    deleteButton.current?.focus()
  }

  function handleDeleted() {
    navigate('/login', { replace: true })
    setUser(null)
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

          {!user.has_password && (
            <p className="field-hint">You are signed in with GitHub, so there is no password to change.</p>
          )}
        </div>

        {user.has_password && (
          <button
            ref={changePasswordButton}
            type="button"
            className="btn btn-secondary account-password-button"
            onClick={() => {
              setMessage('')
              setError('')
              setChangingPassword(true)
            }}
          >
            Change password
          </button>
        )}

        <div className="card-footer">
          <p className={error ? 'form-error' : 'form-success'} role="status">
            {error || message}
          </p>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>

      {changingPassword && (
        <ChangePasswordDialog onClose={closePasswordDialog} onSuccess={handlePasswordChanged} />
      )}

      <section className="card card-danger">
        <div>
          <h2 className="danger-title">Delete account</h2>
          <p className="danger-text">
            Permanently deletes your account, tracked applications and resumes.
          </p>
        </div>
        <button
          ref={deleteButton}
          type="button"
          className="btn btn-danger"
          onClick={() => setConfirmingDelete(true)}
        >
          Delete account
        </button>
      </section>

      {confirmingDelete && (
        <DeleteAccountDialog user={user} onClose={closeDeleteDialog} onDeleted={handleDeleted} />
      )}
    </div>
  )
}
