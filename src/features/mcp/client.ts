import { Client, StreamableHTTPClientTransport, type CallToolResult } from '@modelcontextprotocol/client'
import { z } from 'zod'
import { ApiError } from '@/lib/api-error'
import { env } from '@/lib/env'

// TanStack Query does the caching, so reads below use cacheMode 'refresh' to skip the SDK's own cache.
let connecting: Promise<Client> | null = null

const unreachable = (cause: unknown) =>
  new ApiError(`Cannot connect to the MCP server at ${env.VITE_MCP_URL}. Start it with "npm run mcp".`, 'network', undefined, cause)

/** One shared connection. A failed attempt is forgotten, so the next call tries again. */
function connect() {
  connecting ??= (async () => {
    // 'auto' uses the newest protocol the server offers and falls back to the older handshake.
    const client = new Client({ name: 'react-poc', version: '0.1.0' }, { versionNegotiation: { mode: 'auto' } })
    await client.connect(new StreamableHTTPClientTransport(new URL(env.VITE_MCP_URL)))
    return client
  })().catch((cause: unknown) => {
    connecting = null
    throw unreachable(cause)
  })
  return connecting
}

async function withClient<T>(run: (client: Client) => Promise<T>): Promise<T> {
  const client = await connect()
  try {
    return await run(client)
  } catch (cause) {
    // fetch() reports a server that has gone away as a TypeError.
    if (cause instanceof TypeError) throw unreachable(cause)
    throw cause
  }
}

export const getServerInfo = () =>
  withClient(async (client) => ({
    name: client.getServerVersion()?.name ?? 'Unknown server',
    protocol: client.getNegotiatedProtocolVersion() ?? 'unknown',
  }))

export const listTools = (signal?: AbortSignal) =>
  withClient(async (client) => (await client.listTools(undefined, { signal, cacheMode: 'refresh' })).tools)

export const textOf = (result: CallToolResult) =>
  result.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('\n')

/** Raw call: a tool that fails still resolves, with `isError` set. */
export const callTool = (name: string, args: Record<string, unknown>, signal?: AbortSignal) =>
  withClient((client) => client.callTool({ name, arguments: args }, { signal }))

/** Typed call for known tools: tool failures throw, and the result is validated like any other response. */
export async function callToolAs<S extends z.ZodType>(
  schema: S, name: string, args: Record<string, unknown>, signal?: AbortSignal,
): Promise<z.output<S>> {
  const result = await callTool(name, args, signal)
  if (result.isError) throw new ApiError(textOf(result) || `${name} failed`, 'http')
  return parse(schema, result.structuredContent, name)
}

export async function readJsonResource<S extends z.ZodType>(schema: S, uri: string, signal?: AbortSignal): Promise<z.output<S>> {
  const { contents } = await withClient((client) => client.readResource({ uri }, { signal, cacheMode: 'refresh' }))
  const [first] = contents
  if (!first || !('text' in first)) throw new ApiError(`${uri} has no text content`, 'validation')
  return parse(z.string().transform((text) => JSON.parse(text) as unknown).pipe(schema), first.text, uri)
}

function parse<S extends z.ZodType>(schema: S, data: unknown, source: string): z.output<S> {
  const result = schema.safeParse(data)
  if (result.success) return result.data
  throw new ApiError(`Unexpected response from ${source}: ${z.prettifyError(result.error)}`, 'validation', undefined, result.error)
}
