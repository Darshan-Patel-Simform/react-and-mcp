import { create } from 'zustand'

export interface HttpLogEntry {
  id: number
  at: number
  kind: 'request' | 'success' | 'error' | 'retry' | 'refresh' | 'cancelled'
  label: string
  requestId?: string
  status?: number
  durationMs?: number
  detail?: string
}

const MAX_ENTRIES = 100
let nextId = 0

interface HttpLogState { entries: HttpLogEntry[]; clear: () => void }

export const useHttpLogStore = create<HttpLogState>()((set) => ({
  entries: [],
  clear: () => set({ entries: [] }),
}))

/** Called from the axios interceptors - Zustand stores work fine outside React. */
export function logHttp(entry: Omit<HttpLogEntry, 'id' | 'at'>) {
  useHttpLogStore.setState((s) => ({
    entries: [{ ...entry, id: nextId++, at: Date.now() }, ...s.entries].slice(0, MAX_ENTRIES),
  }))
}
