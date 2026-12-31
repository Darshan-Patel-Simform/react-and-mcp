import { Button } from '@/components/ui'

export function Pagination({ page, pageCount, onChange }: { page: number; pageCount: number; onChange: (page: number) => void }) {
  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-end gap-3 text-sm">
      <Button variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</Button>
      <span>Page {page} of {Math.max(pageCount, 1)}</span>
      <Button variant="secondary" disabled={page >= pageCount} onClick={() => onChange(page + 1)}>Next</Button>
    </nav>
  )
}
