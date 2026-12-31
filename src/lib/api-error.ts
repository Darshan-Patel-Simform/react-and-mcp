import axios from 'axios'

export type ApiErrorKind = 'http' | 'network' | 'cancelled' | 'validation'

/** The only error shape the UI ever sees, whatever actually went wrong. */
export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status?: number

  constructor(message: string, kind: ApiErrorKind, status?: number, cause?: unknown) {
    super(message, { cause })
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  if (axios.isCancel(error)) return new ApiError('Request was cancelled', 'cancelled', undefined, error)
  if (axios.isAxiosError<{ message?: string }>(error)) {
    if (!error.response) {
      return new ApiError('Network error - check your connection', 'network', undefined, error)
    }
    const { status, data } = error.response
    return new ApiError(data?.message ?? `Request failed (${status})`, 'http', status, error)
  }
  return new ApiError(error instanceof Error ? error.message : 'Unknown error', 'network', undefined, error)
}

export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong'
