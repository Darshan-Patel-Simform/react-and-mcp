import { act, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expect, it } from 'vitest'
import { useAuthStore } from '@/stores/auth-store'
import { useCartStore } from '@/stores/cart-store'
import { renderApp } from '@/test/render-app'
import { API, server, testUser } from '@/test/server'

it('shows validation errors without calling the API', async () => {
  const { user } = renderApp('/login')
  await user.click(await screen.findByRole('button', { name: 'Sign in' }))
  expect(await screen.findByText('Username is required')).toBeVisible()
  expect(screen.getByLabelText('Username')).toBeInvalid()
})

it('returns the user to the page they asked for after signing in', async () => {
  const { user, router } = renderApp('/products?page=2')
  await user.click(await screen.findByRole('button', { name: 'Admin' }))
  expect(router.state.location.pathname).toBe('/login')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(await screen.findByText('Product 1')).toBeVisible()
  expect(router.state.location.search).toBe('?page=2')
})

it('shows the server message when sign-in fails', async () => {
  server.use(http.post(`${API}/auth/login`, () => HttpResponse.json({ message: 'Invalid credentials' }, { status: 400 })))
  const { user } = renderApp('/login')
  await user.click(await screen.findByRole('button', { name: 'Admin' }))
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Invalid credentials')
})

it('blocks the users page for non-admins', async () => {
  renderApp('/users', { ...testUser, role: 'user' })
  expect(await screen.findByRole('alert')).toHaveTextContent('needs the "admin" role')
  expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument()
})

it('redirects to login and clears the cart on sign-out', async () => {
  const { user, router } = renderApp('/cart', testUser)
  useCartStore.getState().add({ id: 1, title: 'A', price: 1, thumbnail: '' })
  await user.click(await screen.findByRole('button', { name: 'Sign out' }))
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible()
  expect(router.state.location.pathname).toBe('/login')
  expect(useCartStore.getState().items).toEqual([])
})

it('forgets the page after a deliberate sign-out but keeps it when the session expires', async () => {
  const { user, router } = renderApp('/cart', testUser)
  await user.click(await screen.findByRole('button', { name: 'Sign out' }))
  await screen.findByRole('heading', { name: 'Sign in' })
  expect(router.state.location.state).toBeNull()

  act(() => useAuthStore.getState().signIn(testUser, { accessToken: 'good', refreshToken: 'r1' }))
  await act(() => router.navigate('/cart'))
  await screen.findByRole('heading', { name: 'Cart' })
  act(() => useAuthStore.getState().expireSession())
  await screen.findByRole('heading', { name: 'Sign in' })
  expect(router.state.location.state).toEqual({ from: '/cart' })
})

it('follows a sign-out from another tab', async () => {
  renderApp('/cart', testUser)
  await screen.findByRole('heading', { name: 'Cart' })
  const newValue = JSON.stringify({ state: { user: null, accessToken: null, refreshToken: null, endedByUser: true }, version: 0 })
  localStorage.setItem('poc-auth', newValue)
  act(() => { window.dispatchEvent(new StorageEvent('storage', { key: 'poc-auth', newValue })) })
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible()
})
