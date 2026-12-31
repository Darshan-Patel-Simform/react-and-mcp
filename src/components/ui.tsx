import type { ComponentProps, ReactNode } from 'react'

const variants = {
  primary: 'bg-brand text-white hover:brightness-110',
  secondary: 'border border-line bg-surface hover:bg-page',
  danger: 'bg-red-700 text-white hover:bg-red-800',
  ghost: 'hover:bg-line/60',
}
type Variant = keyof typeof variants

export const buttonClass = (variant: Variant = 'primary', className = '') =>
  `inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`

export function Button({ variant, className, type = 'button', ...props }: ComponentProps<'button'> & { variant?: Variant }) {
  return <button type={type} className={buttonClass(variant, className)} {...props} />
}

export const inputClass =
  'w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm placeholder:text-muted aria-invalid:border-red-600'

export function Card({ className = '', ...props }: ComponentProps<'section'>) {
  return <section className={`rounded-xl border border-line bg-surface p-5 ${className}`} {...props} />
}

export function Badge({ children }: { children: ReactNode }) {
  return <span className="inline-block rounded-full border border-line bg-page px-2 py-0.5 text-xs">{children}</span>
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </header>
  )
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 p-10 text-sm text-muted">
      <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-line border-t-brand" />
      {label}
    </div>
  )
}

export function ErrorPanel({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-xl border border-red-600/50 bg-surface p-5 text-sm">
      <p className="font-medium">Something went wrong</p>
      <p className="mt-1 whitespace-pre-wrap text-muted">{message}</p>
      {onRetry && <Button variant="secondary" className="mt-3" onClick={onRetry}>Try again</Button>}
    </div>
  )
}
