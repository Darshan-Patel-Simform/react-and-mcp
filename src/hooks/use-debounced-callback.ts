import { useCallback, useEffect, useRef } from 'react'

/** Debounce a callback. Always calls the latest version, and never fires after unmount. */
export function useDebouncedCallback<A extends unknown[]>(callback: (...args: A) => void, delayMs: number) {
  const latest = useRef(callback)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => { latest.current = callback })

  const cancel = useCallback(() => clearTimeout(timer.current), [])
  const run = useCallback((...args: A) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => latest.current(...args), delayMs)
  }, [delayMs])

  useEffect(() => cancel, [cancel])
  return [run, cancel] as const
}
