import type { ReactNode } from 'react'
import { Card } from '@/components/ui'

export function Demo({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <Card className="text-sm">
      <h2 className="font-mono font-semibold">{title}</h2>
      <p className="mt-1 mb-4 text-muted">{note}</p>
      {children}
    </Card>
  )
}
