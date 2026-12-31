import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui'

/** Portal + native <dialog>: focus trapping, Escape and inert background come for free. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      className="m-auto w-full max-w-lg rounded-xl border border-line bg-surface p-6 text-ink backdrop:bg-black/50"
    >
      <div className="mb-4 flex items-center justify-between">
        <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
        <Button variant="ghost" aria-label="Close" onClick={onClose}>✕</Button>
      </div>
      {children}
    </dialog>,
    document.body,
  )
}
