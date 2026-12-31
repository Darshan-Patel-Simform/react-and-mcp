import { useMutation } from '@tanstack/react-query'
import { Button, Card, PageHeader } from '@/components/ui'
import { ApiError, errorMessage } from '@/lib/api-error'
import { useHttpLogStore, type HttpLogEntry } from '@/stores/http-log-store'
import { scenarios, type Scenario } from './scenarios'

const symbols: Record<HttpLogEntry['kind'], string> = {
  request: '→', success: '✓', error: '✕', retry: '↻', refresh: '⚿', cancelled: '⊘',
}

function describeError(error: unknown) {
  if (!(error instanceof ApiError)) return errorMessage(error)
  return `ApiError (${error.kind}${error.status ? ` ${error.status}` : ''}): ${error.message}`
}

function ScenarioRow({ scenario }: { scenario: Scenario }) {
  const { mutate, isPending, data, error } = useMutation({ mutationFn: scenario.run, meta: { handlesError: true } })
  return (
    <li className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0 text-sm">
        <p className="font-medium">{scenario.title}</p>
        <p className="text-muted">{scenario.expect}</p>
        <p aria-live="polite" className="mt-1 break-words font-mono text-xs whitespace-pre-wrap">
          {error ? `✕ ${describeError(error)}` : data && `✓ ${data}`}
        </p>
      </div>
      <Button variant="secondary" aria-label={`Run: ${scenario.title}`} disabled={isPending} onClick={() => mutate()}>
        {isPending ? 'Running…' : 'Run'}
      </Button>
    </li>
  )
}

export function Component() {
  const { entries, clear } = useHttpLogStore()
  return (
    <>
      <PageHeader
        title="Interceptor lab"
        description="Each scenario sends real requests to DummyJSON. The log is written by the axios interceptors in src/lib/http.ts."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="font-semibold">Scenarios</h2>
          <ul className="divide-y divide-line">{scenarios.map((s) => <ScenarioRow key={s.id} scenario={s} />)}</ul>
        </Card>
        <Card className="flex max-h-[80vh] flex-col">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">HTTP log, newest first</h2>
            <Button variant="ghost" onClick={clear}>Clear</Button>
          </div>
          <ol aria-label="HTTP log" tabIndex={0} className="flex-1 space-y-2 overflow-auto font-mono text-xs">
            {entries.length === 0 && <li className="text-muted">Run a scenario to see its requests.</li>}
            {entries.map((e) => (
              <li key={e.id} className="border-b border-line pb-2">
                <span aria-hidden className="mr-2">{symbols[e.kind]}</span>
                <span className="font-semibold">{e.kind}</span> {e.label} {e.status}
                <div className="pl-5 text-muted">
                  {[e.requestId && `#${e.requestId}`, e.durationMs !== undefined && `${Math.round(e.durationMs)}ms`, e.detail].filter(Boolean).join(' · ')}
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </>
  )
}
