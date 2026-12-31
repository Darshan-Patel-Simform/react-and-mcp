import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createColumnHelper, getCoreRowModel, useReactTable, type SortingState } from '@tanstack/react-table'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { DataTable } from '@/components/data-table'
import { Pagination } from '@/components/pagination'
import { Badge, Button, ErrorPanel, inputClass, Loading, PageHeader } from '@/components/ui'
import { useDebouncedCallback } from '@/hooks/use-debounced-callback'
import { errorMessage } from '@/lib/api-error'
import { formatPrice } from '@/lib/format'
import { useCartStore } from '@/stores/cart-store'
import { categoriesQuery, productListQuery, productQuery, useDeleteProduct } from './api'
import { CreateProductModal } from './product-form'
import { PAGE_SIZE, productSearchSchema, type Product, type ProductSearch } from './schemas'

const column = createColumnHelper<Product>()
const NO_PRODUCTS: Product[] = []

export function Component() {
  // The URL is the state: filters survive reload, and are shareable and back-button friendly.
  const [params, setParams] = useSearchParams()
  const search = productSearchSchema.parse(Object.fromEntries(params))
  const [creating, setCreating] = useState(false)
  const searchBox = useRef<HTMLInputElement>(null)
  // The last q the box itself applied; any other q in the URL came from navigation.
  const appliedQ = useRef(search.q)

  const queryClient = useQueryClient()
  const { data, isPending, error, refetch, isPlaceholderData } = useQuery(productListQuery(search))
  const { data: categories = [] } = useQuery(categoriesQuery)
  const { mutate: deleteProduct } = useDeleteProduct()
  const addToCart = useCartStore((s) => s.add)

  function updateSearch(patch: Partial<ProductSearch>) {
    const next = { ...search, page: 1, ...patch }
    setParams(
      Object.entries(next)
        .filter(([key, value]) => value && !(key === 'page' && value === 1) && !(key === 'order' && !next.sortBy))
        .map(([key, value]) => [key, String(value)] as [string, string]),
      { replace: patch.q !== undefined },
    )
  }
  const [searchFor, cancelSearch] = useDebouncedCallback((q: string) => {
    appliedQ.current = q
    updateSearch({ q, category: '' })
  }, 400)

  // The box is uncontrolled so typing stays ahead of the URL; sync it when the URL changes elsewhere.
  useEffect(() => {
    if (search.q === appliedQ.current) return
    appliedQ.current = search.q
    cancelSearch()
    if (searchBox.current) searchBox.current.value = search.q
  }, [search.q, cancelSearch])

  const columns = useMemo(() => [
    column.accessor('title', {
      header: 'Product',
      cell: ({ row: { original: p } }) => (
        <Link
          to={`/products/${p.id}`}
          className="flex items-center gap-3 font-medium hover:underline"
          onMouseEnter={() => queryClient.prefetchQuery(productQuery(p.id))}
          onFocus={() => queryClient.prefetchQuery(productQuery(p.id))}
        >
          <img src={p.thumbnail} alt="" loading="lazy" className="size-10 rounded bg-page object-contain" />
          {p.title}
        </Link>
      ),
    }),
    column.accessor('category', { header: 'Category', enableSorting: false, cell: (c) => <Badge>{c.getValue()}</Badge> }),
    column.accessor('price', { header: 'Price', cell: (c) => formatPrice(c.getValue()) }),
    column.accessor('rating', { header: 'Rating', cell: (c) => c.getValue().toFixed(1) }),
    column.accessor('stock', { header: 'Stock' }),
    column.display({
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row: { original: p } }) => (
        <div className="flex justify-end gap-1">
          <Button variant="secondary" aria-label={`Add ${p.title} to cart`} onClick={() => addToCart(p)}>Add</Button>
          <Button variant="ghost" aria-label={`Delete ${p.title}`} onClick={() => deleteProduct(p.id)}>Delete</Button>
        </div>
      ),
    }),
  ], [addToCart, deleteProduct, queryClient])

  const sorting: SortingState = search.sortBy ? [{ id: search.sortBy, desc: search.order === 'desc' }] : []
  const table = useReactTable({
    data: data?.products ?? NO_PRODUCTS,
    columns,
    state: { sorting },
    manualSorting: true, // the server sorts and paginates
    onSortingChange: (updater) => {
      const next = (typeof updater === 'function' ? updater(sorting) : updater)[0]
      updateSearch({ sortBy: next?.id as ProductSearch['sortBy'], order: next?.desc ? 'desc' : 'asc' })
    },
    getCoreRowModel: getCoreRowModel(),
    getRowId: (p) => String(p.id),
  })

  return (
    <>
      <PageHeader
        title="Products"
        description="Server-side search, sorting and pagination, all stored in the URL. Hover a product to prefetch it."
        actions={<Button onClick={() => setCreating(true)}>New product</Button>}
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <input
          ref={searchBox}
          type="search"
          aria-label="Search products"
          placeholder="Search products…"
          defaultValue={search.q}
          onChange={(e) => searchFor(e.target.value)}
          className={`${inputClass} max-w-xs`}
        />
        <select
          aria-label="Category"
          value={search.category}
          onChange={(e) => {
            cancelSearch()
            updateSearch({ category: e.target.value, q: '' })
            if (searchBox.current) searchBox.current.value = ''
          }}
          className={`${inputClass} max-w-52`}
        >
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
      </div>

      {isPending ? <Loading label="Loading products…" />
        : !data ? <ErrorPanel message={errorMessage(error)} onRetry={() => refetch()} />
        : (
          <div className={isPlaceholderData ? 'opacity-60 transition-opacity' : ''} aria-busy={isPlaceholderData}>
            <DataTable table={table} caption="Products" />
            <Pagination page={search.page} pageCount={Math.ceil(data.total / PAGE_SIZE)} onChange={(page) => updateSearch({ page })} />
          </div>
        )}
      {creating && <CreateProductModal onClose={() => setCreating(false)} />}
    </>
  )
}
