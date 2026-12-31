import { delay, http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { getMe } from '@/features/auth/api'
import { api, postsApi, request } from '@/lib/http'
import { useAuthStore } from '@/stores/auth-store'
import { API, server, testUser } from '@/test/server'

const signInWith = (accessToken: string) =>
  useAuthStore.getState().signIn(testUser, { accessToken, refreshToken: 'r1' })

/** Register a handler that counts its calls. */
function counted(method: 'get' | 'post', path: string, respond: (call: number, request: Request) => Response | Promise<Response>) {
  const counter = { calls: 0 }
  server.use(http[method](`${API}${path}`, ({ request }) => respond(++counter.calls, request)))
  return counter
}

describe('auth header', () => {
  it('sends the token to our API but never to third parties', async () => {
    signInWith('good')
    const seen: Record<string, string | null> = {}
    server.use(
      http.get(`${API}/a`, ({ request }) => { seen.own = request.headers.get('Authorization'); return HttpResponse.json({}) }),
      http.get('https://jsonplaceholder.typicode.com/a', ({ request }) => { seen.other = request.headers.get('Authorization'); return HttpResponse.json({}) }),
    )
    await Promise.all([api.get('/a'), postsApi.get('/a')])
    expect(seen).toEqual({ own: 'Bearer good', other: null })
  })
})

describe('token refresh', () => {
  it('refreshes once for parallel 401s and replays every request', async () => {
    signInWith('stale')
    const refresh = counted('post', '/auth/refresh', async () => {
      await delay(20)
      return HttpResponse.json({ accessToken: 'good', refreshToken: 'r2' })
    })
    const users = await Promise.all([getMe(), getMe(), getMe()])
    expect(users.map((u) => u.username)).toEqual(['emilys', 'emilys', 'emilys'])
    expect(refresh.calls).toBe(1)
    expect(useAuthStore.getState()).toMatchObject({ accessToken: 'good', refreshToken: 'r2' })
  })

  it('signs out when the refresh token is rejected', async () => {
    signInWith('stale')
    counted('post', '/auth/refresh', () => HttpResponse.json({ message: 'Invalid refresh token' }, { status: 403 }))
    await expect(getMe()).rejects.toMatchObject({ kind: 'http', status: 401 })
    expect(useAuthStore.getState().user).toBeNull()
  })

  it('keeps the session when the refresh fails for a network reason', async () => {
    signInWith('stale')
    counted('post', '/auth/refresh', () => HttpResponse.error())
    await expect(getMe()).rejects.toMatchObject({ kind: 'network' })
    expect(useAuthStore.getState().user).not.toBeNull()
  })

  it.each([408, 429])('keeps the session when the refresh fails with %i', async (status) => {
    signInWith('stale')
    counted('post', '/auth/refresh', () => HttpResponse.json({}, { status }))
    await expect(getMe()).rejects.toMatchObject({ status })
    expect(useAuthStore.getState().user).not.toBeNull()
  })

  it('does not sign out the next user when an old refresh is rejected late', async () => {
    signInWith('stale')
    counted('post', '/auth/refresh', () => {
      useAuthStore.getState().signOut()
      useAuthStore.getState().signIn({ ...testUser, id: 2 }, { accessToken: 'b', refreshToken: 'rb' })
      return HttpResponse.json({}, { status: 403 })
    })
    await expect(getMe()).rejects.toMatchObject({ kind: 'cancelled' })
    expect(useAuthStore.getState()).toMatchObject({ user: { id: 2 }, accessToken: 'b' })
  })

  it('does not write back a session that another tab ended', async () => {
    signInWith('stale')
    counted('post', '/auth/refresh', () => {
      localStorage.setItem('poc-auth', JSON.stringify({ state: { user: null, accessToken: null, refreshToken: null }, version: 0 }))
      return HttpResponse.json({ accessToken: 'good', refreshToken: 'r2' })
    })
    await expect(getMe()).rejects.toMatchObject({ kind: 'cancelled' })
    expect(useAuthStore.getState().user).toBeNull()
    expect(localStorage.getItem('poc-auth')).not.toContain('good')
  })

  it('does not restore a session the user ended during the refresh', async () => {
    signInWith('stale')
    counted('post', '/auth/refresh', () => {
      useAuthStore.getState().signOut()
      return HttpResponse.json({ accessToken: 'good', refreshToken: 'r2' })
    })
    await expect(getMe()).rejects.toMatchObject({ kind: 'cancelled' })
    expect(useAuthStore.getState().accessToken).toBeNull()
  })

  it('does not loop when the new token is rejected too', async () => {
    signInWith('stale')
    const refresh = counted('post', '/auth/refresh', () => HttpResponse.json({ accessToken: 'still-bad', refreshToken: 'r2' }))
    await expect(getMe()).rejects.toMatchObject({ status: 401 })
    expect(refresh.calls).toBe(1)
  })
})

describe('retry', () => {
  const unavailable = () => HttpResponse.json({ message: 'Down' }, { status: 503 })

  it('retries a GET until it succeeds', async () => {
    const flaky = counted('get', '/flaky', (call) => (call < 3 ? unavailable() : HttpResponse.json('ok')))
    expect((await api.get('/flaky')).data).toBe('ok')
    expect(flaky.calls).toBe(3)
  })

  it('gives up after two retries with a normalised error', async () => {
    const down = counted('get', '/down', unavailable)
    await expect(api.get('/down')).rejects.toMatchObject({ name: 'ApiError', status: 503, message: 'Down' })
    expect(down.calls).toBe(3)
  })

  it('never retries a POST or a 4xx', async () => {
    const post = counted('post', '/x', unavailable)
    const missing = counted('get', '/x', () => HttpResponse.json({}, { status: 404 }))
    await expect(api.post('/x')).rejects.toMatchObject({ status: 503 })
    await expect(api.get('/x')).rejects.toMatchObject({ status: 404 })
    expect([post.calls, missing.calls]).toEqual([1, 1])
  })

  it('does not replay a request after sign-out', async () => {
    signInWith('good')
    const down = counted('get', '/down', () => { useAuthStore.getState().signOut(); return unavailable() })
    await expect(api.get('/down')).rejects.toMatchObject({ kind: 'cancelled' })
    expect(down.calls).toBe(1)
  })

  it('does not retry a cancelled request', async () => {
    const slow = counted('get', '/slow', async () => { await delay(200); return HttpResponse.json({}) })
    const controller = new AbortController()
    const pending = api.get('/slow', { signal: controller.signal })
    setTimeout(() => controller.abort(), 50)
    await expect(pending).rejects.toMatchObject({ kind: 'cancelled' })
    expect(slow.calls).toBeLessThanOrEqual(1)
  })
})

it('rejects a body that does not match the schema', async () => {
  counted('get', '/shape', () => HttpResponse.json({ id: 1 }))
  await expect(request(z.object({ id: z.string() }), { url: '/shape' })).rejects.toMatchObject({ kind: 'validation' })
})
