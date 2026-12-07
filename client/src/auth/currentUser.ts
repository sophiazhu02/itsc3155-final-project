import { useAuth } from './AuthContext'

export function useCurrentUserId(): number | null {
  return useAuth().user?.id ?? null
}
