import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'
import type { User } from '@/features/auth/schemas'

interface Tokens { accessToken: string; refreshToken: string }
interface AuthState {
  user: User | null
  accessToken: string | null
  refreshToken: string | null
  /** True after a deliberate sign-out, false when the session expired. */
  endedByUser: boolean
  signIn: (user: User, tokens: Tokens) => void
  setTokens: (tokens: Tokens) => void
  signOut: () => void
  expireSession: () => void
}

const STORAGE_KEY = 'poc-auth'
const signedOut = { user: null, accessToken: null, refreshToken: null }

export const useAuthStore = create<AuthState>()(
  devtools(
    persist(
      (set) => ({
        ...signedOut,
        endedByUser: false,
        signIn: (user, tokens) =>
          set({ user, accessToken: tokens.accessToken, refreshToken: tokens.refreshToken, endedByUser: false }, false, 'signIn'),
        setTokens: ({ accessToken, refreshToken }) => set({ accessToken, refreshToken }, false, 'setTokens'),
        signOut: () => set({ ...signedOut, endedByUser: true }, false, 'signOut'),
        expireSession: () => set({ ...signedOut, endedByUser: false }, false, 'expireSession'),
      }),
      { name: STORAGE_KEY },
    ),
    { name: 'auth', enabled: import.meta.env.DEV },
  ),
)

// Follow sign-in, sign-out and refreshed tokens from other tabs. A null value means storage was cleared.
window.addEventListener('storage', ({ key, newValue }) => {
  if (key !== STORAGE_KEY && key !== null) return
  if (newValue === null) useAuthStore.getState().signOut()
  else void useAuthStore.persist.rehydrate()
})
