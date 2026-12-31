import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { QueryBoundary } from '@/components/query-boundary'
import { Badge, Button, Card, inputClass, PageHeader } from '@/components/ui'
import { restockRequestsQuery, serverInfoQuery, stockReportQuery, useCreateRestockRequest } from './api'
import { ToolExplorer } from './tool-explorer'

const RESTOCK_QUANTITY = 50

export function Component() {
  return (
    <>
      <PageHeader
        title="MCP"
        description="The browser talks to a .NET server over the Model Context Protocol. AI assistants can connect to the same server and use the same tools."
      />
      {/* One boundary: every section needs the same server, so show a single error when it is down. */}
      <QueryBoundary>
        <ServerInfo />
        <StockPanel />
        <h2 className="mt-8 mb-1 text-lg font-semibold">Tool explorer</h2>
        <p className="mb-4 text-sm text-muted">These forms are generated from the schemas the server publishes.</p>
        <ToolExplorer />
      </QueryBoundary>
    </>
  )
}

function ServerInfo() {
  const { data } = useSuspenseQuery(serverInfoQuery)
  return <p className="mb-4 flex flex-wrap gap-2"><Badge>{data.name}</Badge><Badge>Protocol {data.protocol}</Badge></p>
}

function StockPanel() {
  const [threshold, setThreshold] = useState(2)
  return (
    <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Low stock</h2>
          <label className="flex items-center gap-2 text-sm">
            At or below
            <select value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} className={`${inputClass} w-auto!`}>
              {[0, 2, 5, 10].map((n) => <option key={n}>{n}</option>)}
            </select>
          </label>
        </div>
        <QueryBoundary key={threshold}><LowStockList threshold={threshold} /></QueryBoundary>
      </Card>
      <Card>
        <h2 className="mb-3 font-semibold">Restock requests</h2>
        <RestockRequests />
      </Card>
    </div>
  )
}

function LowStockList({ threshold }: { threshold: number }) {
  const { data } = useSuspenseQuery(stockReportQuery(threshold))
  const create = useCreateRestockRequest()
  return (
    <>
      <p className="mb-2 text-sm text-muted">{data.lowStockCount} of {data.totalProducts} products</p>
      <ul className="max-h-80 divide-y divide-line overflow-auto">
        {data.lowStock.map((product) => (
          <li key={product.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span>{product.title} <span className="text-muted">({product.stock} left)</span></span>
            <Button
              variant="secondary"
              aria-label={`Restock ${product.title}`}
              disabled={create.isPending}
              onClick={() => create.mutate({ productId: product.id, quantity: RESTOCK_QUANTITY })}
            >
              Restock {RESTOCK_QUANTITY}
            </Button>
          </li>
        ))}
      </ul>
    </>
  )
}

function RestockRequests() {
  const { data } = useQuery({ ...restockRequestsQuery, throwOnError: (_error, query) => query.state.data === undefined })
  if (!data) return <p className="text-sm text-muted">Loading…</p>
  if (data.length === 0) return <p className="text-sm text-muted">None yet. They are kept until the server restarts.</p>
  return (
    <ul className="space-y-1 text-sm">
      {data.map((r) => <li key={r.id}>#{r.id} {r.title} × {r.quantity}</li>)}
    </ul>
  )
}
