import { useAuth } from './useAuth'

export function useCurrentUserId(): number | null {
  return useAuth().user?.id ?? null
}
