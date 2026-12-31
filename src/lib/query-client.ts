import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ApiError, errorMessage } from '@/lib/api-error'
import { useAuthStore } from '@/stores/auth-store'
import { useCartStore } from '@/stores/cart-store'

export const queryClient = new QueryClient({
  defaultOptions: {
    // Retries live in the axios interceptor; retrying here too would multiply them.
    queries: { staleTime: 60_000, retry: false, refetchOnWindowFocus: false },
  },
  queryCache: new QueryCache({
    // First-load failures render inline; only a failed background refetch needs a toast.
    onError: (error, query) => {
      if (query.state.data !== undefined && !(error instanceof ApiError && error.kind === 'cancelled')) {
        toast.error(`Could not refresh: ${errorMessage(error)}`)
      }
    },
  }),
  mutationCache: new MutationCache({
    onError: (error, _vars, _result, mutation) => {
      if (!mutation.meta?.handlesError) toast.error(errorMessage(error))
    },
  }),
})

// However a session ends (button, failed refresh or another tab), leave nothing for the next user.
useAuthStore.subscribe((state, previous) => {
  if (previous.user && previous.user.id !== state.user?.id) {
    queryClient.clear()
    useCartStore.getState().clear()
  }
})
