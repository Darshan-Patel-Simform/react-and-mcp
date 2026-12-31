# React POC

A small admin app showing how the libraries commonly used in production React fit together. It runs on public APIs, so there is no backend to set up. Only the MCP page needs the small .NET server in this repo.

```bash
npm install
npm run dev      # http://localhost:5173
```

Needs Node 22.13 or newer. On the login page, choose a demo account (Admin, Moderator or User) to fill the form.

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run mcp` | .NET MCP server on http://localhost:5100/mcp (needs the .NET 10 SDK) |
| `npm test` | Unit and integration tests (no network needed) |
| `npm run lint` / `npm run typecheck` | Static checks |
| `npm run build` | Type check and production build |

## What to look at

| Page | Shows | Main libraries |
|---|---|---|
| Login | Schema-validated form, redirect back to the requested page | React Hook Form, Zod |
| Dashboard | Suspense data loading, chart | TanStack Query, Recharts |
| Products | Server-side table with URL state, debounced search, prefetching, optimistic delete, create and edit forms | TanStack Query and Table, React Router |
| Posts | Infinite scroll, virtualised rows | TanStack Query and Virtual |
| Users | Role-restricted route, client-side table | TanStack Table |
| Cart | Persisted client state | Zustand |
| **Interceptor lab** | Eight scenarios against the live API, with a log of every request | Axios, Zustand |
| MCP | Calling a .NET MCP server from the browser, forms generated from tool schemas | MCP TypeScript and C# SDKs |
| React features | Hooks, concurrent features, React 19 actions, error boundaries, portals, Activity | React |

## Interceptors

Everything is in [`src/lib/http.ts`](src/lib/http.ts).

1. **Request:** adds the bearer token and an `X-Request-Id`, and starts a timer.
2. **401:** refreshes the token, then replays the request. Requests that fail together share one refresh. If the refresh token is rejected, the user is signed out; a network failure does not sign them out.
3. **5xx or network error:** retries with exponential backoff, for idempotent methods only.
4. **Any other failure:** becomes an `ApiError`, the only error type the UI handles.

`request(schema, config)` then checks the response body with Zod. JSONPlaceholder has its own client, so the token is never sent to it.

## MCP

The [Model Context Protocol](https://modelcontextprotocol.io) is a standard way to offer tools and data to AI assistants and other clients. Run `npm run mcp` and `npm run dev` in two terminals, then open the MCP page.

| The server offers | What it does |
|---|---|
| Tool `search_products` | Finds products in DummyJSON |
| Tool `stock_report` | Lists products at or below a stock threshold |
| Tool `create_restock_request` | Records a request, in memory only |
| Resource `restock://requests` | The requests recorded so far |
| Prompt `restock_plan` | Instructions an AI client can offer to its user |

- **Add a tool:** add a `[McpServerTool]` method to [`InventoryTools.cs`](mcp-server/InventoryTools.cs) and restart the server. The tool explorer builds its form from the published schema.
- **Use it from Claude Code:** `claude mcp add --transport http inventory http://localhost:5100/mcp`
- **Different port or origin:** set `VITE_MCP_URL` in the app and `Mcp:AllowedOrigins` in [`appsettings.json`](mcp-server/appsettings.json).

## Where state lives

| Kind of state | Tool |
|---|---|
| Data from the server | TanStack Query |
| Shared client state (session, cart, theme) | Zustand |
| Filters, sorting, page number | The URL |
| Form input | React Hook Form |
| Everything else | `useState` / `useReducer` |

## Structure

```
src/
  app/         routes and layout
  features/    one folder per feature: page, API calls, schemas, tests
  components/  shared UI
  lib/         HTTP client, query client, errors, env
  stores/      Zustand stores
  hooks/       shared hooks
  test/        test setup and mock server
mcp-server/    .NET MCP server
```

## Before using this in production

- **Tokens are in `localStorage`** to keep the refresh flow visible. Any XSS could read them; prefer `HttpOnly` cookies set by your own backend.
- **Role checks are only in the UI.** The server must enforce them too.
- **The MCP server has no authentication.** It only listens on localhost. CORS limits browsers, not other clients, so add authorization before exposing it.
- **DummyJSON does not save writes.** Mutations update the query cache by hand; with a real API, invalidate the query instead.

Some packages are held below their latest major version: React Router 7 (8 needs Node 22.22+), TypeScript 6 (typescript-eslint does not support 7 yet), and TanStack Table 8 and MSW 2 (their newer majors were not evaluated here).
