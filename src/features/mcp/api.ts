import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { z } from 'zod'
import { callToolAs, getServerInfo, listTools, readJsonResource } from './client'

const stockItemSchema = z.object({ id: z.number(), title: z.string(), category: z.string(), stock: z.number() })
const stockReportSchema = z.object({ totalProducts: z.number(), lowStockCount: z.number(), lowStock: z.array(stockItemSchema) })
const restockRequestSchema = z.object({ id: z.number(), productId: z.number(), title: z.string(), quantity: z.number() })

const restockKey = ['mcp', 'restock-requests'] as const

export const serverInfoQuery = queryOptions({ queryKey: ['mcp', 'server'], queryFn: getServerInfo })

export const toolsQuery = queryOptions({ queryKey: ['mcp', 'tools'], queryFn: ({ signal }) => listTools(signal) })

export const stockReportQuery = (threshold: number) =>
  queryOptions({
    queryKey: ['mcp', 'stock-report', threshold],
    queryFn: ({ signal }) => callToolAs(stockReportSchema, 'stock_report', { threshold }, signal),
  })

export const restockRequestsQuery = queryOptions({
  queryKey: restockKey,
  queryFn: ({ signal }) => readJsonResource(z.array(restockRequestSchema), 'restock://requests', signal),
})

export function useCreateRestockRequest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (args: { productId: number; quantity: number }) =>
      callToolAs(restockRequestSchema, 'create_restock_request', args),
    onSuccess: ({ title, quantity }) => {
      toast.success(`Requested ${quantity} × ${title}`)
      return queryClient.invalidateQueries({ queryKey: restockKey })
    },
  })
}
