import { useMutation } from '@tanstack/react-query'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button, buttonClass, Card, PageHeader } from '@/components/ui'
import { formatPrice } from '@/lib/format'
import { request } from '@/lib/http'
import { useAuthStore } from '@/stores/auth-store'
import { selectTotal, useCartStore } from '@/stores/cart-store'

export function Component() {
  const { items, setQuantity, removeOrdered, clear } = useCartStore()
  const total = useCartStore(selectTotal)
  const userId = useAuthStore((s) => s.user?.id)

  const checkout = useMutation({
    // The order is passed in, so onSuccess sees what was sent rather than the current cart.
    mutationFn: (order: { userId?: number; products: { id: number; quantity: number }[] }) =>
      request(z.object({ id: z.number() }), {
        method: 'post', url: '/carts/add',
        data: order,
      }),
    onSuccess: ({ id }, order) => {
      // Someone else may have signed in meanwhile; their cart is not ours to change.
      if (useAuthStore.getState().user?.id !== order.userId) return
      removeOrdered(order.products)
      toast.success(`Order #${id} placed (simulated)`)
    },
  })

  const placeOrder = () =>
    checkout.mutate({ userId, products: items.map(({ id, quantity }) => ({ id, quantity })) })

  return (
    <>
      <PageHeader title="Cart" description="Client state in Zustand, persisted to localStorage." />
      {items.length === 0 ? (
        <Card className="text-center">
          <p className="mb-4 text-muted">Your cart is empty.</p>
          <Link to="/products" className={buttonClass()}>Browse products</Link>
        </Card>
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {items.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-4 py-3">
                <img src={item.thumbnail} alt="" className="size-12 rounded bg-page object-contain" />
                <span className="flex-1 font-medium">{item.title}</span>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" aria-label={`Decrease ${item.title}`} onClick={() => setQuantity(item.id, item.quantity - 1)}>−</Button>
                  <span className="w-6 text-center">{item.quantity}</span>
                  <Button variant="secondary" aria-label={`Increase ${item.title}`} onClick={() => setQuantity(item.id, item.quantity + 1)}>+</Button>
                </div>
                <span className="w-28 text-right">{formatPrice(item.price * item.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
            <strong>Total {formatPrice(total)}</strong>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={clear}>Clear</Button>
              <Button disabled={checkout.isPending} onClick={placeOrder}>{checkout.isPending ? 'Placing order…' : 'Checkout'}</Button>
            </div>
          </div>
        </Card>
      )}
    </>
  )
}
