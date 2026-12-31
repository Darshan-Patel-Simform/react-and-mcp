import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface CartItem { id: number; title: string; price: number; thumbnail: string; quantity: number }
interface CartState {
  items: CartItem[]
  add: (item: Omit<CartItem, 'quantity'>) => void
  setQuantity: (id: number, quantity: number) => void
  /** Take ordered quantities out, keeping anything added since the order was sent. */
  removeOrdered: (ordered: Pick<CartItem, 'id' | 'quantity'>[]) => void
  clear: () => void
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      // Callers may pass a whole product; persist only the fields the cart needs.
      add: ({ id, title, price, thumbnail }) =>
        set(({ items }) => ({
          items: items.some((i) => i.id === id)
            ? items.map((i) => (i.id === id ? { ...i, quantity: i.quantity + 1 } : i))
            : [...items, { id, title, price, thumbnail, quantity: 1 }],
        })),
      setQuantity: (id, quantity) =>
        set(({ items }) => ({
          items: quantity < 1
            ? items.filter((i) => i.id !== id)
            : items.map((i) => (i.id === id ? { ...i, quantity } : i)),
        })),
      removeOrdered: (ordered) =>
        set(({ items }) => {
          const quantities = new Map(ordered.map((o) => [o.id, o.quantity]))
          return {
            items: items
              .map((i) => ({ ...i, quantity: i.quantity - (quantities.get(i.id) ?? 0) }))
              .filter((i) => i.quantity > 0),
          }
        }),
      clear: () => set({ items: [] }),
    }),
    { name: 'poc-cart' },
  ),
)

// Selectors: components re-render only when the derived value changes.
export const selectCount = (s: CartState) => s.items.reduce((n, i) => n + i.quantity, 0)
export const selectTotal = (s: CartState) => s.items.reduce((n, i) => n + i.quantity * i.price, 0)
