import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Badge, Button, Card, ErrorPanel, Loading, PageHeader } from '@/components/ui'
import { errorMessage } from '@/lib/api-error'
import { formatPrice } from '@/lib/format'
import { useCartStore } from '@/stores/cart-store'
import { productQuery } from './api'
import { EditProductModal } from './product-form'

export function Component() {
  const id = Number(useParams().id)
  const { data: product, isPending, error, refetch } = useQuery(productQuery(id))
  const addToCart = useCartStore((s) => s.add)
  const [editing, setEditing] = useState(false)

  if (isPending) return <Loading label="Loading product…" />
  // With cached data, a failed refresh only shows a toast (see query-client.ts).
  if (!product) return <ErrorPanel message={errorMessage(error)} onRetry={() => refetch()} />

  return (
    <>
      {/* React 19 hoists <title> into <head> */}
      <title>{`${product.title} · React POC`}</title>
      <Link to="/products" className="mb-4 inline-block text-sm text-muted hover:underline">← All products</Link>
      <PageHeader
        title={product.title}
        description={product.brand}
        actions={<>
          <Button variant="secondary" onClick={() => setEditing(true)}>Edit</Button>
          <Button onClick={() => addToCart(product)}>Add to cart</Button>
        </>}
      />
      <Card className="grid gap-6 md:grid-cols-2">
        <img src={product.images[0] ?? product.thumbnail} alt={product.title} className="h-72 w-full rounded-lg bg-page object-contain" />
        <div className="space-y-4">
          <p className="text-2xl font-semibold">{formatPrice(product.price)}</p>
          <p className="text-sm">{product.description}</p>
          <p className="text-sm text-muted">{product.stock} in stock · rated {product.rating.toFixed(1)} of 5</p>
          <div className="flex flex-wrap gap-2">
            <Badge>{product.category}</Badge>
            {product.tags.map((tag) => <Badge key={tag}>{tag}</Badge>)}
          </div>
        </div>
      </Card>
      {editing && <EditProductModal product={product} onClose={() => setEditing(false)} />}
    </>
  )
}
