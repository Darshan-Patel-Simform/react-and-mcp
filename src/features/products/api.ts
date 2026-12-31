import { keepPreviousData, queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { z } from 'zod'
import { request } from '@/lib/http'
import {
  categorySchema, PAGE_SIZE, productPageSchema, productSchema,
  type Product, type ProductFormValues, type ProductPage, type ProductSearch,
} from './schemas'

const keys = {
  all: ['products'] as const,
  lists: ['products', 'list'] as const,
  detail: (id: number) => ['products', 'detail', id] as const,
}

function listUrl({ q, category }: ProductSearch) {
  if (q) return '/products/search'
  if (category) return `/products/category/${encodeURIComponent(category)}`
  return '/products'
}

// queryOptions() gives one typed definition shared by useQuery, prefetchQuery and the cache.
export const productListQuery = (search: ProductSearch) =>
  queryOptions({
    queryKey: [...keys.lists, search],
    queryFn: ({ signal }) =>
      request(productPageSchema, {
        url: listUrl(search),
        params: {
          q: search.q || undefined,
          limit: PAGE_SIZE,
          skip: (search.page - 1) * PAGE_SIZE,
          sortBy: search.sortBy,
          order: search.sortBy && search.order,
        },
        signal, // TanStack Query aborts superseded requests through axios
      }),
    placeholderData: keepPreviousData,
  })

export const productQuery = (id: number) =>
  queryOptions({
    queryKey: keys.detail(id),
    queryFn: ({ signal }) => request(productSchema, { url: `/products/${id}`, signal }),
  })

export const categoriesQuery = queryOptions({
  queryKey: [...keys.all, 'categories'],
  queryFn: ({ signal }) => request(z.array(categorySchema), { url: '/products/categories', signal }),
  staleTime: Infinity,
})

const toPayload = ({ tags, ...values }: ProductFormValues) => ({ ...values, tags: tags.map((t) => t.value) })

// DummyJSON accepts writes but does not save them. So successful mutations patch the cache;
// against a real API you would call invalidateQueries() here instead.

export function useCreateProduct() {
  return useMutation({
    mutationFn: (values: ProductFormValues) =>
      request(z.object({ id: z.number(), title: z.string() }), {
        method: 'post', url: '/products/add', data: toPayload(values),
      }),
    onSuccess: ({ id, title }) =>
      toast.success(`Created "${title}" (id ${id})`, { description: 'DummyJSON simulates writes, so it will not appear in the list.' }),
  })
}

export function useUpdateProduct(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: ProductFormValues) =>
      request(z.object({ id: z.number() }), { method: 'patch', url: `/products/${id}`, data: toPayload(values) }),
    onSuccess: (_response, values) => {
      const patch = toPayload(values)
      queryClient.setQueryData<Product>(keys.detail(id), (old) => old && { ...old, ...patch })
      queryClient.setQueriesData<ProductPage>({ queryKey: keys.lists }, (old) =>
        old && { ...old, products: old.products.map((p) => (p.id === id ? { ...p, ...patch } : p)) })
      toast.success('Product updated')
    },
  })
}

/** Optimistic delete: the row disappears immediately and comes back if the request fails. */
export function useDeleteProduct() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      request(z.object({ isDeleted: z.literal(true) }), { method: 'delete', url: `/products/${id}` }),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: keys.lists })
      const removed = queryClient.getQueriesData<ProductPage>({ queryKey: keys.lists }).flatMap(([key, page]) => {
        const index = page?.products.findIndex((p) => p.id === id) ?? -1
        if (!page || index < 0) return []
        return [{ key, product: page.products[index]!, following: new Set(page.products.slice(index + 1).map((p) => p.id)) }]
      })
      queryClient.setQueriesData<ProductPage>({ queryKey: keys.lists }, (old) =>
        old && old.products.some((p) => p.id === id)
          ? { products: old.products.filter((p) => p.id !== id), total: old.total - 1 }
          : old)
      return { removed }
    },
    // Put back only this product: restoring whole lists would undo other deletes that overlap this one.
    onError: (_error, id, result) => {
      result?.removed.forEach(({ key, product, following }) =>
        queryClient.setQueryData<ProductPage>(key, (old) => {
          if (!old || old.products.some((p) => p.id === id)) return old
          const next = old.products.findIndex((p) => following.has(p.id))
          const at = next < 0 ? old.products.length : next
          return { products: old.products.toSpliced(at, 0, product), total: old.total + 1 }
        }))
    },
    // onMutate may have cancelled the first load of a list on screen; nothing else would restart it.
    onSettled: () => {
      void queryClient.refetchQueries({
        queryKey: keys.lists,
        type: 'active',
        predicate: ({ state }) => state.status === 'pending' && state.fetchStatus === 'idle',
      })
    },
    onSuccess: () => toast.success('Product deleted'),
  })
}
