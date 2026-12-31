import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { routes } from '@/app/router'
import type { User } from '@/features/auth/schemas'
import { queryClient } from '@/lib/query-client'
import { useAuthStore } from '@/stores/auth-store'

/** Render the real routes at a URL, optionally signed in. */
export function renderApp(url: string, user?: User) {
  if (user) useAuthStore.getState().signIn(user, { accessToken: 'good', refreshToken: 'r1' })
  const router = createMemoryRouter(routes, { initialEntries: [url] })
  render(<QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>)
  return { router, user: userEvent.setup() }
}
