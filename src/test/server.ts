import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import type { User } from '@/features/auth/schemas'
import type { Product } from '@/features/products/schemas'

export const API = 'https://dummyjson.com'

export const testUser: User = {
  id: 1, username: 'emilys', firstName: 'Emily', lastName: 'Johnson', email: 'e@example.com', image: '', role: 'admin',
}
export const makeProduct = (id: number, title = `Product ${id}`): Product => ({
  id, title, description: 'A very good product', category: 'beauty', price: 10, rating: 4, stock: 5, tags: [], thumbnail: '', images: [],
})

/** Accepts only the token `good`, like an API whose old tokens have expired. */
export const requireGoodToken = (request: Request) =>
  request.headers.get('Authorization') === 'Bearer good'
    ? null
    : HttpResponse.json({ message: 'Invalid/Expired Token!' }, { status: 401 })

export const server = setupServer(
  http.get(`${API}/auth/me`, ({ request }) => requireGoodToken(request) ?? HttpResponse.json(testUser)),
  http.post(`${API}/auth/refresh`, () => HttpResponse.json({ accessToken: 'good', refreshToken: 'r2' })),
  http.post(`${API}/auth/login`, () => HttpResponse.json({ accessToken: 'good', refreshToken: 'r1' })),
  http.get(`${API}/products/categories`, () => HttpResponse.json([{ slug: 'beauty', name: 'Beauty' }])),
  http.get(`${API}/products`, () => HttpResponse.json({ products: [makeProduct(1), makeProduct(2)], total: 25 })),
)
