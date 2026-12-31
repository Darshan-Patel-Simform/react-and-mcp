import { useId, type ComponentProps } from 'react'
import { inputClass } from '@/components/ui'

/** `register()` passes ref as a normal prop - no forwardRef needed since React 19. */
export function FormField({ label, error, ...props }: ComponentProps<'input'> & { label: string; error?: string }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">{label}</label>
      <input
        id={id}
        className={inputClass}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        {...props}
      />
      {error && <p id={`${id}-error`} className="mt-1 text-xs text-red-700 dark:text-red-400">{error}</p>}
    </div>
  )
}
