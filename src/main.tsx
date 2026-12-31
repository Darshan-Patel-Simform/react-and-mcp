import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { Toaster } from 'sonner'
import { routes } from '@/app/router'
import { queryClient } from '@/lib/query-client'
import { useThemeStore } from '@/stores/theme-store'
import './index.css'

const router = createBrowserRouter(routes)

function ThemedToaster() {
  return <Toaster theme={useThemeStore((s) => s.theme)} position="bottom-right" closeButton />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <ThemedToaster />
      <ReactQueryDevtools buttonPosition="bottom-left" />
    </QueryClientProvider>
  </StrictMode>,
)
