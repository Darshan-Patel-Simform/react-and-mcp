import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { queryClient } from '@/lib/query-client'
import { retryPolicy } from '@/lib/http'
import { useAuthStore } from '@/stores/auth-store'
import { useCartStore } from '@/stores/cart-store'
import { useHttpLogStore } from '@/stores/http-log-store'
import { server } from './server'

retryPolicy.baseDelayMs = 1

// Any request without a handler fails the test, so the suite never touches the network.
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => {
  cleanup()
  server.resetHandlers()
  queryClient.clear()
  useAuthStore.getState().signOut()
  useCartStore.getState().clear()
  useHttpLogStore.getState().clear()
})
afterAll(() => server.close())
