export type AuthUser = {
  id: number
  name: string
  email: string
  created_at: string
  updated_at: string
  // false for GitHub-only accounts
  has_password: boolean
}

export async function fetchCurrentUser(signal?: AbortSignal): Promise<AuthUser | null> {
  const res = await fetch('/api/auth/me', { signal })
  if (res.status === 401) return null
  if (!res.ok) {
    throw new Error(`Could not load session (${res.status})`)
  }
  return res.json()
}

export async function loginWithPassword(
  email: string,
  password: string,
): Promise<AuthUser> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    throw new Error(body?.error ?? `Unable to log in (${res.status})`)
  }
  return body as AuthUser
}

export async function logoutRequest(): Promise<void> {
  const res = await fetch('/api/auth/logout', { method: 'POST' })
  if (!res.ok) {
    throw new Error(`Unable to log out (${res.status})`)
  }
}
