import { act, screen, waitFor, within } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import { expect, it } from 'vitest'
import { queryClient } from '@/lib/query-client'
import { useCartStore } from '@/stores/cart-store'
import { renderApp } from '@/test/render-app'
import { API, makeProduct, server, testUser } from '@/test/server'

it('puts sorting and pagination in the URL and the request', async () => {
  const requests: URLSearchParams[] = []
  server.use(http.get(`${API}/products`, ({ request }) => {
    requests.push(new URL(request.url).searchParams)
    return HttpResponse.json({ products: [makeProduct(1)], total: 25 })
  }))
  const { user, router } = renderApp('/products', testUser)
  await user.click(await screen.findByRole('button', { name: 'Next' }))
  await waitFor(() => expect(router.state.location.search).toBe('?page=2'))
  await waitFor(() => expect(requests.at(-1)?.get('skip')).toBe('10'))

  await user.click(screen.getByRole('button', { name: /Price/ }))
  await waitFor(() => expect(requests.at(-1)?.get('sortBy')).toBe('price'))
  expect(router.state.location.search).not.toContain('page')
})

it('falls back to defaults for invalid URL params', async () => {
  renderApp('/products?page=banana&sortBy=nope', testUser)
  expect(await screen.findByText('Page 1 of 3')).toBeVisible()
})

it('debounces search', async () => {
  const queries: (string | null)[] = []
  server.use(http.get(`${API}/products/search`, ({ request }) => {
    queries.push(new URL(request.url).searchParams.get('q'))
    return HttpResponse.json({ products: [makeProduct(9, 'Phone')], total: 1 })
  }))
  const { user } = renderApp('/products', testUser)
  await user.type(await screen.findByRole('searchbox'), 'phone')
  expect(await screen.findByText('Phone', {}, { timeout: 3000 })).toBeVisible()
  expect(queries).toEqual(['phone'])
})

it('removes a row optimistically and restores it when the delete fails', async () => {
  server.use(http.delete(`${API}/products/1`, async () => {
    await delay(100)
    return HttpResponse.json({ message: 'Nope' }, { status: 500 })
  }))
  const { user } = renderApp('/products', testUser)
  await user.click(await screen.findByRole('button', { name: 'Delete Product 1' }))
  await waitFor(() => expect(screen.queryByText('Product 1')).not.toBeInTheDocument())
  expect(await screen.findByText('Product 1')).toBeVisible()
})

it('validates and submits the product form, including dynamic tags', async () => {
  let body: unknown
  server.use(http.post(`${API}/products/add`, async ({ request }) => {
    body = await request.json()
    return HttpResponse.json({ id: 195, title: 'Lamp' }, { status: 201 })
  }))
  const { user } = renderApp('/products', testUser)
  await user.click(await screen.findByRole('button', { name: 'New product' }))
  const dialog = within(await screen.findByRole('dialog'))
  await user.type(await dialog.findByLabelText('Title'), 'Lamp')
  await user.click(dialog.getByRole('button', { name: 'Save' }))
  expect(await dialog.findByText('Enter a price')).toBeVisible()

  await user.type(dialog.getByLabelText('Description'), 'A bright desk lamp')
  await user.selectOptions(dialog.getByLabelText('Category'), 'beauty')
  await user.type(dialog.getByLabelText('Price'), '12.5')
  await user.type(dialog.getByLabelText('Stock'), '3')
  await user.click(dialog.getByRole('button', { name: 'Add tag' }))
  await user.type(dialog.getByLabelText('Tag 1'), 'home')
  await user.click(dialog.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(body).toEqual({ title: 'Lamp', description: 'A bright desk lamp', category: 'beauty', price: 12.5, stock: 3, tags: ['home'] })
})

it('restores only the failed product when deletes overlap', async () => {
  server.use(
    http.delete(`${API}/products/1`, async () => { await delay(150); return HttpResponse.json({}, { status: 500 }) }),
    http.delete(`${API}/products/2`, () => HttpResponse.json({ isDeleted: true })),
  )
  const { user } = renderApp('/products', testUser)
  await user.click(await screen.findByRole('button', { name: 'Delete Product 1' }))
  await user.click(screen.getByRole('button', { name: 'Delete Product 2' }))
  await waitFor(() => expect(screen.queryByText('Product 1')).not.toBeInTheDocument())
  expect(await screen.findByText('Product 1')).toBeVisible()
  expect(screen.queryByText('Product 2')).not.toBeInTheDocument()
})

it('still loads the next page when a delete interrupts it', async () => {
  server.use(
    http.get(`${API}/products`, async ({ request }) => {
      if (new URL(request.url).searchParams.get('skip') === '0') return HttpResponse.json({ products: [makeProduct(1)], total: 25 })
      await delay(200)
      return HttpResponse.json({ products: [makeProduct(11)], total: 25 })
    }),
    http.delete(`${API}/products/1`, () => HttpResponse.json({ isDeleted: true })),
  )
  const { user } = renderApp('/products', testUser)
  await user.click(await screen.findByRole('button', { name: 'Next' }))
  await screen.findByText('Page 2 of 3')
  await user.click(screen.getByRole('button', { name: 'Delete Product 1' }))
  expect(await screen.findByText('Product 11')).toBeVisible()
})

it('clears the search box when navigation drops the search', async () => {
  server.use(http.get(`${API}/products/search`, () => HttpResponse.json({ products: [makeProduct(9, 'Phone')], total: 1 })))
  const { user } = renderApp('/products?q=phone', testUser)
  expect(await screen.findByRole('searchbox')).toHaveValue('phone')
  await user.click(screen.getByRole('link', { name: 'Products' }))
  await waitFor(() => expect(screen.getByRole('searchbox')).toHaveValue(''))
})

it('keeps the product and the open form when a background refresh fails', async () => {
  let fail = false
  server.use(http.get(`${API}/products/1`, () =>
    fail ? HttpResponse.json({}, { status: 503 }) : HttpResponse.json(makeProduct(1))))
  const { user } = renderApp('/products/1', testUser)
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  fail = true
  await act(() => queryClient.refetchQueries({ queryKey: ['products', 'detail', 1] }))
  expect(queryClient.getQueryState(['products', 'detail', 1])?.status).toBe('error')
  expect(screen.getByRole('dialog')).toBeVisible()
})

it('keeps items added to the cart during checkout', async () => {
  server.use(http.post(`${API}/carts/add`, async () => { await delay(100); return HttpResponse.json({ id: 51 }) }))
  const { user } = renderApp('/cart', testUser)
  act(() => useCartStore.getState().add(makeProduct(1)))
  await user.click(await screen.findByRole('button', { name: 'Checkout' }))
  act(() => useCartStore.getState().add(makeProduct(2)))
  await waitFor(() => expect(useCartStore.getState().items.map((i) => i.id)).toEqual([2]))
})
