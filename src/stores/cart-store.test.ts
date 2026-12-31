import { expect, it } from 'vitest'
import { selectCount, selectTotal, useCartStore } from './cart-store'

const item = { id: 1, title: 'A', price: 2.5, thumbnail: '' }
const cart = () => useCartStore.getState()

it('merges repeated items and derives count and total', () => {
  cart().add(item)
  cart().add(item)
  cart().add({ ...item, id: 2, price: 10 })
  expect(cart().items).toHaveLength(2)
  expect(selectCount(cart())).toBe(3)
  expect(selectTotal(cart())).toBe(15)
})

it('stores only the cart fields of a larger object', () => {
  const product = { ...item, description: 'long text', images: ['a.png'] }
  cart().add(product)
  expect(cart().items).toEqual([{ ...item, quantity: 1 }])
})

it('removes an item when its quantity reaches zero', () => {
  cart().add(item)
  cart().setQuantity(1, 0)
  expect(cart().items).toEqual([])
})

it('removes only the ordered quantities', () => {
  cart().add(item)
  cart().add(item)
  cart().add({ ...item, id: 2 })
  cart().removeOrdered([{ id: 1, quantity: 1 }])
  expect(cart().items.map((i) => [i.id, i.quantity])).toEqual([[1, 1], [2, 1]])
})
