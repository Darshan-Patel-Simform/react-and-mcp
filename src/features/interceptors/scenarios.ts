import { z } from 'zod'
import { getMe } from '@/features/auth/api'
import { api, request } from '@/lib/http'
import { useAuthStore } from '@/stores/auth-store'

// DummyJSON answers 401 to a malformed token (a merely tampered one gets a 500).
const BROKEN_TOKEN = 'expired-token'
const breakAccessToken = () => useAuthStore.setState({ accessToken: BROKEN_TOKEN })

export interface Scenario {
  id: string
  title: string
  expect: string
  run: () => Promise<string>
}

export const scenarios: Scenario[] = [
  {
    id: 'success',
    title: 'Authenticated request',
    expect: 'The request interceptor adds the bearer token and a correlation id.',
    run: async () => `Hello ${(await getMe()).firstName}`,
  },
  {
    id: 'refresh',
    title: 'Expired token',
    expect: 'A real 401, then a token refresh, then the original request is replayed.',
    run: async () => {
      breakAccessToken()
      return `Recovered as ${(await getMe()).firstName}`
    },
  },
  {
    id: 'parallel',
    title: 'Five expired requests at once',
    expect: 'Five 401s share a single refresh, then all five are replayed.',
    run: async () => {
      breakAccessToken()
      const users = await Promise.all(Array.from({ length: 5 }, getMe))
      return `${users.length} of 5 succeeded`
    },
  },
  {
    id: 'retry',
    title: 'Server error (503)',
    expect: 'Two retries with exponential backoff, then a normalised ApiError.',
    run: async () => {
      await api.get('/http/503')
      return 'Succeeded'
    },
  },
  {
    id: 'not-found',
    title: 'Client error (404)',
    expect: 'No retry, because repeating a 4xx cannot help.',
    run: async () => {
      await api.get('/products/999999')
      return 'Succeeded'
    },
  },
  {
    id: 'cancel',
    title: 'Cancelled request',
    expect: 'A 3 second request is aborted after 500ms and is not retried.',
    run: async () => {
      await api.get('/products/1', { params: { delay: 3000 }, signal: AbortSignal.timeout(500) })
      return 'Succeeded'
    },
  },
  {
    id: 'schema',
    title: 'Unexpected response shape',
    expect: 'HTTP 200, but Zod rejects the body before it reaches a component.',
    run: async () => {
      await request(z.object({ id: z.string() }), { url: '/products/1' })
      return 'Succeeded'
    },
  },
  {
    id: 'session-end',
    title: 'Refresh token rejected',
    expect: 'The refresh fails too, so you are signed out and sent to the login page.',
    run: async () => {
      useAuthStore.setState({ accessToken: BROKEN_TOKEN, refreshToken: BROKEN_TOKEN })
      return `Recovered as ${(await getMe()).firstName}`
    },
  },
]
