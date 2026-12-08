import type { AuthUser } from './auth'

// Body for PATCH /api/users/me. Send only the fields that changed;
// current_password is required with password.
export type AccountChanges = {
  name?: string
  email?: string
  password?: string
  current_password?: string
}

async function errorFrom(res: Response, fallback: string): Promise<Error> {
  const body = await res.json().catch(() => null)
  return new Error(body?.error ?? `${fallback} (${res.status})`)
}

export async function updateAccount(changes: AccountChanges): Promise<AuthUser> {
  const res = await fetch('/api/users/me', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(changes),
  })
  if (!res.ok) throw await errorFrom(res, 'Could not save your changes')
  return res.json()
}

// Also ends the session on the server. password is required unless the account is GitHub-only.
export async function deleteAccount(password?: string): Promise<void> {
  const res = await fetch('/api/users/me', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(password ? { password } : {}),
  })
  if (!res.ok) throw await errorFrom(res, 'Could not delete your account')
}
