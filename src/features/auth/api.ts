import { useMutation } from '@tanstack/react-query'
import { request } from '@/lib/http'
import { useAuthStore } from '@/stores/auth-store'
import { loginResponseSchema, userSchema, type LoginInput } from './schemas'

export const getMe = () => request(userSchema, { url: '/auth/me' })

async function login(input: LoginInput) {
  const tokens = await request(loginResponseSchema, {
    method: 'post',
    url: '/auth/login',
    data: { ...input, expiresInMins: 30 },
    skipAuth: true,
  })
  // The login response has no role, so load the full profile before opening the session.
  const user = await request(userSchema, {
    url: '/auth/me',
    skipAuth: true,
    headers: { Authorization: `Bearer ${tokens.accessToken}` },
  })
  return { user, tokens }
}

export function useLogin() {
  return useMutation({
    mutationFn: login,
    meta: { handlesError: true },
    onSuccess: ({ user, tokens }) => useAuthStore.getState().signIn(user, tokens),
  })
}
