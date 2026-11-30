// The seeded demo user (demo@careersquare.dev). Pages import the current user
// from here instead of hardcoding an id.
// TODO: swap this for the real auth state once login/signup is merged.
export const DEMO_USER_ID = 1

export function useCurrentUserId(): number {
  return DEMO_USER_ID
}
