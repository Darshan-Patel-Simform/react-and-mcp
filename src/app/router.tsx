import { Link, useRouteError, type RouteObject } from 'react-router'
import { ErrorPanel, Loading, PageHeader } from '@/components/ui'
import { GuestOnly, RequireAuth, RequireRole } from '@/features/auth/guards'
import { errorMessage } from '@/lib/api-error'
import { Layout } from './layout'

function RouteError() {
  return <div className="p-8"><ErrorPanel message={errorMessage(useRouteError())} onRetry={() => window.location.reload()} /></div>
}

function NotFound() {
  return <><PageHeader title="Page not found" /><Link to="/" className="underline">Back to dashboard</Link></>
}

/** Every page is its own chunk, loaded on navigation. */
export const routes: RouteObject[] = [
  {
    errorElement: <RouteError />,
    HydrateFallback: Loading,
    children: [
      {
        element: <GuestOnly />,
        children: [{ path: '/login', lazy: () => import('@/features/auth/login-page') }],
      },
      {
        element: <RequireAuth />,
        children: [{
          element: <Layout />,
          children: [{
            // Nested boundary: a crashing page keeps the navigation usable.
            errorElement: <RouteError />,
            children: [
              { index: true, lazy: () => import('@/features/dashboard/dashboard-page') },
              { path: 'products', lazy: () => import('@/features/products/products-page') },
              { path: 'products/:id', lazy: () => import('@/features/products/product-detail-page') },
              { path: 'posts', lazy: () => import('@/features/posts/posts-page') },
              { path: 'cart', lazy: () => import('@/features/cart/cart-page') },
              { path: 'interceptors', lazy: () => import('@/features/interceptors/interceptors-page') },
              { path: 'mcp', lazy: () => import('@/features/mcp/mcp-page') },
              { path: 'playground', lazy: () => import('@/features/playground/playground-page') },
              {
                element: <RequireRole role="admin" />,
                children: [{ path: 'users', lazy: () => import('@/features/users/users-page') }],
              },
              { path: '*', element: <NotFound /> },
            ],
          }],
        }],
      },
    ],
  },
]
