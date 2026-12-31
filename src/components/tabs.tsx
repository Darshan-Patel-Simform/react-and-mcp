import { Activity, createContext, use, useId, useState, type KeyboardEvent, type ReactNode } from 'react'

/** Compound component: Tabs shares state with Tab and TabPanel through context. */
interface TabsContextValue { active: string; select: (id: string) => void; baseId: string }
const TabsContext = createContext<TabsContextValue | null>(null)

function useTabs() {
  const context = use(TabsContext)
  if (!context) throw new Error('Tab components must be rendered inside <Tabs>')
  return context
}

export function Tabs({ defaultTab, children }: { defaultTab: string; children: ReactNode }) {
  const [active, select] = useState(defaultTab)
  const baseId = useId()
  return <TabsContext value={{ active, select, baseId }}>{children}</TabsContext>
}

function onArrowKey(event: KeyboardEvent<HTMLDivElement>) {
  const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
  if (!step) return
  const tabs = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role=tab]')]
  const next = tabs.at((tabs.indexOf(event.target as HTMLButtonElement) + step) % tabs.length)
  next?.focus()
  next?.click()
}

export function TabList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="tablist" aria-label={label} onKeyDown={onArrowKey} className="mb-6 flex flex-wrap gap-1 border-b border-line">
      {children}
    </div>
  )
}

export function Tab({ id, children }: { id: string; children: ReactNode }) {
  const { active, select, baseId } = useTabs()
  const selected = active === id
  return (
    <button
      type="button" role="tab" id={`${baseId}-${id}-tab`} aria-controls={`${baseId}-${id}-panel`}
      aria-selected={selected} tabIndex={selected ? 0 : -1} onClick={() => select(id)}
      className={`-mb-px border-b-2 px-4 py-2 text-sm ${selected ? 'border-brand font-semibold' : 'border-transparent text-muted'}`}
    >
      {children}
    </button>
  )
}

/** <Activity> hides inactive panels but keeps their state, and pauses their effects. */
export function TabPanel({ id, children }: { id: string; children: ReactNode }) {
  const { active, baseId } = useTabs()
  return (
    <Activity mode={active === id ? 'visible' : 'hidden'}>
      <div role="tabpanel" id={`${baseId}-${id}-panel`} aria-labelledby={`${baseId}-${id}-tab`} className="grid items-start gap-6 lg:grid-cols-2">
        {children}
      </div>
    </Activity>
  )
}
