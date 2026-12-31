import axios, { type AxiosError, type AxiosInstance, type AxiosRequestConfig } from 'axios'
import { z } from 'zod'
import { ApiError, toApiError } from '@/lib/api-error'
import { env } from '@/lib/env'
import { useAuthStore } from '@/stores/auth-store'
import { logHttp } from '@/stores/http-log-store'

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Do not attach the token or try to refresh (login, refresh, third-party APIs). */
    skipAuth?: boolean
    /** Retries for idempotent requests that fail with a 5xx or network error. */
    maxRetries?: number
    _retries?: number
    _refreshed?: boolean
    _requestId?: string
    _startedAt?: number
    _sentToken?: string
    _sentUserId?: number
  }
}

const TIMEOUT_MS = 15_000
const DEFAULT_RETRIES = 2
const IDEMPOTENT = new Set(['get', 'head', 'options'])
/** Mutable so tests don't have to wait for real backoff. */
export const retryPolicy = { baseDelayMs: 400 }

/** Statuses that mean the refresh token itself is invalid, unlike e.g. 408 or 429. */
const REFRESH_REJECTED = new Set([400, 401, 403])

const tokensSchema = z.object({ accessToken: z.string(), refreshToken: z.string() })

// ---- Single-flight token refresh --------------------------------------------
// Many requests can fail with 401 at once; they all await one promise per refresh token.
let refreshing: { refreshToken: string | null; promise: Promise<string> } | null = null

async function requestNewToken(): Promise<string> {
  const { refreshToken, user } = useAuthStore.getState()

  /** The newer token if this user's session was renewed meanwhile, or null if nothing changed. */
  function supersedingToken() {
    // Another tab may have written the session before its storage event reached us.
    void useAuthStore.persist.rehydrate()
    const now = useAuthStore.getState()
    if (now.refreshToken === refreshToken) return null
    if (now.accessToken && now.user?.id === user?.id) return now.accessToken
    throw new ApiError('Session changed during refresh', 'cancelled')
  }

  logHttp({ kind: 'refresh', label: 'POST /auth/refresh', detail: 'Access token rejected, refreshing' })
  try {
    // Bare axios on purpose: going through `api` would re-enter these interceptors.
    const { data } = await axios.post(
      `${env.VITE_API_URL}/auth/refresh`,
      { refreshToken, expiresInMins: 30 },
      { timeout: TIMEOUT_MS },
    )
    const tokens = tokensSchema.parse(data)
    // The user may have signed out while this was in flight; don't resurrect the session.
    const newer = supersedingToken()
    if (newer) return newer
    useAuthStore.getState().setTokens(tokens)
    logHttp({ kind: 'refresh', label: 'POST /auth/refresh', detail: 'New tokens stored' })
    return tokens.accessToken
  } catch (cause) {
    const error = toApiError(cause)
    // Only a definite rejection ends the session. Being offline or rate limited must not sign the user out.
    if (error.status && REFRESH_REJECTED.has(error.status)) {
      const newer = supersedingToken()
      if (newer) return newer
      useAuthStore.getState().expireSession()
      logHttp({ kind: 'error', label: 'Session', detail: 'Refresh token rejected, signed out', status: error.status })
      throw new ApiError('Your session has expired', 'http', 401, cause)
    }
    throw error
  }
}

function refreshAccessToken() {
  const { refreshToken } = useAuthStore.getState()
  if (refreshing?.refreshToken !== refreshToken) {
    const flight = {
      refreshToken,
      promise: requestNewToken().finally(() => {
        if (refreshing === flight) refreshing = null
      }),
    }
    refreshing = flight
  }
  return refreshing!.promise
}

/** A replay must never carry the old user's token, or run as whoever signed in next. */
function assertSameSession(config: AxiosRequestConfig) {
  if (config._sentToken && useAuthStore.getState().user?.id !== config._sentUserId) {
    throw new ApiError('Session changed before the request was retried', 'cancelled')
  }
}

function sleep(ms: number, signal?: AxiosRequestConfig['signal']) {
  return new Promise<void>((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer)
      reject(new ApiError('Request was cancelled', 'cancelled'))
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener?.('abort', abort)
      resolve()
    }, ms)
    if (signal?.aborted) abort()
    else signal?.addEventListener?.('abort', abort)
  })
}

const labelOf = (config: AxiosRequestConfig) =>
  `${(config.method ?? 'get').toUpperCase()} ${config.url ?? ''}`

function createClient(defaults: AxiosRequestConfig): AxiosInstance {
  const client = axios.create({ timeout: TIMEOUT_MS, ...defaults })

  // ---- Request interceptor: correlation id, timing, auth header --------------
  client.interceptors.request.use((config) => {
    config._requestId ??= crypto.randomUUID().slice(0, 8)
    config._startedAt = performance.now()

    if (!config.skipAuth) {
      config.headers.set('X-Request-Id', config._requestId)
      const { accessToken: token, user } = useAuthStore.getState()
      if (token) {
        config.headers.set('Authorization', `Bearer ${token}`)
        config._sentToken = token
        config._sentUserId = user?.id
      }
    }
    logHttp({
      kind: 'request',
      requestId: config._requestId,
      label: labelOf(config),
      detail: config.headers.has('Authorization') ? 'Bearer token attached' : 'Anonymous',
    })
    return config
  })

  // ---- Response interceptor: logging, refresh, retry, error normalisation ----
  client.interceptors.response.use(
    (response) => {
      const { config } = response
      logHttp({
        kind: 'success',
        requestId: config._requestId,
        label: labelOf(config),
        status: response.status,
        durationMs: performance.now() - (config._startedAt ?? 0),
      })
      return response
    },
    async (cause: AxiosError) => {
      const error = toApiError(cause)
      const config = cause.config
      if (!config) throw error

      logHttp({
        kind: error.kind === 'cancelled' ? 'cancelled' : 'error',
        requestId: config._requestId,
        label: labelOf(config),
        status: error.status,
        detail: error.message,
        durationMs: performance.now() - (config._startedAt ?? 0),
      })
      if (error.kind === 'cancelled') throw error

      // 1. Expired token: refresh once, then replay the original request.
      if (error.status === 401 && !config.skipAuth && !config._refreshed && config._sentToken) {
        const current = useAuthStore.getState().accessToken
        if (!current) throw error
        assertSameSession(config)
        // Another request may already have refreshed while this one was in flight.
        if (current === config._sentToken) await refreshAccessToken()
        assertSameSession(config)
        return client({ ...config, _refreshed: true })
      }

      // 2. Transient failure: exponential backoff, idempotent methods only.
      const transient = error.kind === 'network' || (error.status ?? 0) >= 500
      const retries = config._retries ?? 0
      const maxRetries = config.maxRetries ?? DEFAULT_RETRIES
      if (transient && retries < maxRetries && IDEMPOTENT.has((config.method ?? 'get').toLowerCase())) {
        const delay = retryPolicy.baseDelayMs * 2 ** retries
        logHttp({
          kind: 'retry',
          requestId: config._requestId,
          label: labelOf(config),
          detail: `Retry ${retries + 1}/${maxRetries} in ${delay}ms`,
        })
        await sleep(delay, config.signal)
        assertSameSession(config)
        return client({ ...config, _retries: retries + 1 })
      }

      // 3. Everything else reaches callers as an ApiError.
      throw error
    },
  )
  return client
}

/** Authenticated API (DummyJSON). */
export const api = createClient({ baseURL: env.VITE_API_URL })
/** Third-party API: same logging and retries, but our token is never sent to it. */
export const postsApi = createClient({ baseURL: env.VITE_POSTS_API_URL, skipAuth: true })

/** Perform a request and validate the body, so components can trust the types. */
export async function request<S extends z.ZodType>(
  schema: S,
  config: AxiosRequestConfig,
  client: AxiosInstance = api,
): Promise<z.output<S>> {
  const { data } = await client.request<unknown>(config)
  const result = schema.safeParse(data)
  if (!result.success) {
    const message = `Unexpected response from ${labelOf(config)}: ${z.prettifyError(result.error)}`
    logHttp({ kind: 'error', label: labelOf(config), detail: 'Zod rejected the response body' })
    throw new ApiError(message, 'validation', undefined, result.error)
  }
  return result.data
}
