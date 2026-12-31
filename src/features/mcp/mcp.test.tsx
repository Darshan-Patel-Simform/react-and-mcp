import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderApp } from '@/test/render-app'
import { server, testUser } from '@/test/server'
import { toArguments, toolFields } from './tool-form'

const MCP_URL = 'http://localhost:5100/mcp'

interface Rpc { id?: number; method: string; params?: { name?: string; arguments?: Record<string, unknown> } }

const tools = [
  {
    name: 'search_products', title: 'Search products', annotations: { readOnlyHint: true },
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string' }, limit: { type: 'integer', default: 5 } },
      required: ['query'],
    },
  },
]

/** A minimal MCP server that speaks the older handshake, so this also covers protocol fallback. */
function fakeMcpServer() {
  const calls: Rpc['params'][] = []
  const requests: unknown[] = []
  const authorization: (string | null)[] = []

  const callTool = ({ name, arguments: args = {} }: NonNullable<Rpc['params']>) => {
    calls.push({ name, arguments: args })
    if (name === 'stock_report') {
      const lowStock = [{ id: 7, title: 'Lamp', category: 'home', stock: 1 }]
      return { content: [], structuredContent: { totalProducts: 20, lowStockCount: 1, lowStock } }
    }
    if (name === 'create_restock_request') {
      const request = { id: requests.length + 1, title: 'Lamp', ...args }
      requests.push(request)
      return { content: [], structuredContent: request }
    }
    if (args.limit === 99) return { isError: true, content: [{ type: 'text', text: 'limit must be between 1 and 50.' }] }
    return { content: [], structuredContent: { products: [{ title: 'Phone' }] } }
  }

  const resultOf = ({ method, params }: Rpc) => {
    switch (method) {
      case 'initialize':
        return { protocolVersion: '2025-06-18', capabilities: { tools: {}, resources: {} }, serverInfo: { name: 'fake', version: '1' } }
      case 'tools/list': return { tools }
      case 'resources/read': return { contents: [{ uri: 'restock://requests', text: JSON.stringify(requests) }] }
      case 'tools/call': return callTool(params ?? {})
    }
  }

  server.use(
    http.get(MCP_URL, () => new HttpResponse(null, { status: 405 })),
    http.post(MCP_URL, async ({ request }) => {
      authorization.push(request.headers.get('Authorization'))
      const rpc = (await request.json()) as Rpc
      if (rpc.id === undefined) return new HttpResponse(null, { status: 202 })
      const result = resultOf(rpc)
      return HttpResponse.json(result
        ? { jsonrpc: '2.0', id: rpc.id, result }
        : { jsonrpc: '2.0', id: rpc.id, error: { code: -32601, message: 'Method not found' } })
    }),
  )
  return { calls, authorization }
}

describe('MCP page', () => {
  // Runs first: the client keeps its connection once it has one.
  it('explains how to start the server, then recovers on retry', async () => {
    // React logs errors caught by a boundary; Node crashes trying to print this one's happy-dom nodes.
    vi.spyOn(console, 'error').mockImplementation(() => {})
    server.use(http.post(MCP_URL, () => HttpResponse.error()))
    const { user } = renderApp('/mcp', testUser)
    expect(await screen.findByText(/npm run mcp/)).toBeVisible()

    server.resetHandlers()
    fakeMcpServer()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Lamp')).toBeVisible()
  })

  describe('with a server', () => {
    let fake: ReturnType<typeof fakeMcpServer>
    beforeEach(() => { fake = fakeMcpServer() })

    it('creates a restock request and refreshes the list, without sending the auth token', async () => {
      const { user } = renderApp('/mcp', testUser)
      await user.click(await screen.findByRole('button', { name: 'Restock Lamp' }))
      expect(await screen.findByText('#1 Lamp × 50')).toBeVisible()
      expect(fake.calls.at(-1)).toEqual({ name: 'create_restock_request', arguments: { productId: 7, quantity: 50 } })
      expect(new Set(fake.authorization)).toEqual(new Set([null]))
    })

    it('runs a tool from its generated form and shows tool errors', async () => {
      const { user } = renderApp('/mcp', testUser)
      await user.type(await screen.findByLabelText('query'), 'phone')
      await user.click(screen.getByRole('button', { name: 'Run tool' }))
      expect(await screen.findByLabelText('Tool result')).toHaveTextContent('Phone')
      expect(fake.calls.at(-1)?.arguments).toEqual({ query: 'phone', limit: 5 })

      await user.clear(screen.getByLabelText('limit'))
      await user.type(screen.getByLabelText('limit'), '99')
      await user.click(screen.getByRole('button', { name: 'Run tool' }))
      expect(within(await screen.findByRole('alert')).getByText('limit must be between 1 and 50.')).toBeVisible()
    })
  })
})

describe('tool form', () => {
  const fields = toolFields({
    inputSchema: {
      type: 'object',
      properties: {
        note: { type: ['string', 'null'], default: null },
        count: { type: 'integer' },
        urgent: { type: 'boolean' },
        size: { type: 'string', enum: ['s', 'm'] },
        tags: { type: 'array' },
      },
      required: ['count'],
    },
  })
  const form = (values: Record<string, string>) => {
    const data = new FormData()
    Object.entries(values).forEach(([key, value]) => data.set(key, value))
    return data
  }

  it('maps JSON Schema types to field kinds', () => {
    expect(fields.map((f) => f.kind)).toEqual(['text', 'integer', 'boolean', 'choice', 'json'])
    expect(fields.filter((f) => f.required).map((f) => f.name)).toEqual(['count'])
  })

  it('converts values and omits blanks', () => {
    expect(toArguments(fields, form({ note: '', count: '0', urgent: 'false', size: 'm', tags: '["a"]' })))
      .toEqual({ count: 0, urgent: false, size: 'm', tags: ['a'] })
    expect(() => toArguments(fields, form({ tags: '[' }))).toThrow('tags must be valid JSON')
  })
})
