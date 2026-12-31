import { useState } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import { Modal } from '@/components/modal'
import { Button, ErrorPanel } from '@/components/ui'
import { errorMessage } from '@/lib/api-error'
import { Demo } from './demo'

function Bomb({ armed }: { armed: boolean }) {
  if (armed) throw new Error('Thrown while rendering <Bomb />')
  return <p>All good so far.</p>
}

function BoundaryDemo() {
  const [armed, setArmed] = useState(false)
  return (
    <Demo title="Error boundary" note="A render error is contained here; the rest of the page keeps working.">
      <ErrorBoundary
        onReset={() => setArmed(false)}
        fallbackRender={({ error, resetErrorBoundary }) => <ErrorPanel message={errorMessage(error)} onRetry={resetErrorBoundary} />}
      >
        <Bomb armed={armed} />
        <Button className="mt-3" variant="danger" onClick={() => setArmed(true)}>Throw</Button>
      </ErrorBoundary>
    </Demo>
  )
}

function PortalDemo() {
  const [open, setOpen] = useState(false)
  return (
    <Demo title="createPortal" note="Rendered into document.body, but still part of this React tree.">
      <Button variant="secondary" onClick={() => setOpen(true)}>Open modal</Button>
      {open && <Modal title="Hello from a portal" onClose={() => setOpen(false)}><p className="text-sm">Press Escape to close.</p></Modal>}
    </Demo>
  )
}

export function CompositionDemos() {
  return (
    <>
      <BoundaryDemo />
      <PortalDemo />
      <Demo title="Compound components + Activity" note="These tabs are built this way.">
        <p>Change the counter in the State tab, switch away and come back: its state is preserved.</p>
      </Demo>
    </>
  )
}
