import {
  memo, startTransition, Suspense, use, useActionState, useDeferredValue, useOptimistic, useState, useTransition,
} from 'react'
import { useFormStatus } from 'react-dom'
import { ErrorBoundary } from 'react-error-boundary'
import { z } from 'zod'
import { Button, ErrorPanel, inputClass, Loading } from '@/components/ui'
import { errorMessage } from '@/lib/api-error'
import { api, request } from '@/lib/http'
import { Demo } from './demo'

const quoteSchema = z.object({ quote: z.string(), author: z.string() })
type Quote = z.infer<typeof quoteSchema>
const fetchQuote = () => request(quoteSchema, { url: '/quotes/random' })

function QuoteText({ promise }: { promise: Promise<Quote> }) {
  const { quote, author } = use(promise)
  return <blockquote className="border-l-2 border-line pl-3">{quote} <cite className="block text-muted">{author}</cite></blockquote>
}

function UseDemo() {
  // The promise is created by an event, not during render, so it stays stable across renders.
  const [promise, setPromise] = useState<Promise<Quote>>()
  const [isPending, startLoading] = useTransition()
  const load = () => startLoading(() => setPromise(fetchQuote()))
  return (
    <Demo title="use() + Suspense + useTransition" note="The transition keeps the old quote on screen while the next one loads.">
      <ErrorBoundary
        resetKeys={[promise]}
        fallbackRender={({ error }) => <ErrorPanel message={errorMessage(error)} />}
      >
        <Suspense fallback={<Loading />}>{promise && <QuoteText promise={promise} />}</Suspense>
      </ErrorBoundary>
      <Button className="mt-3" variant="secondary" disabled={isPending} onClick={load}>{isPending ? 'Loading…' : 'Random quote'}</Button>
    </Demo>
  )
}

interface Comment { id: string; text: string; sending?: boolean }
interface CommentFormState { error: string | null; draft: string }

function SubmitButton() {
  const { pending } = useFormStatus()
  return <Button type="submit" disabled={pending}>{pending ? 'Sending…' : 'Send'}</Button>
}

function OptimisticDemo() {
  const [saved, setSaved] = useState<Comment[]>([])
  const [comments, addOptimistic] = useOptimistic(saved, (current, added: Comment) => [...current, added])
  const [{ error, draft }, submit] = useActionState(async (_previous: CommentFormState, form: FormData): Promise<CommentFormState> => {
    const text = String(form.get('text')).trim()
    if (!text) return { error: 'Write something first', draft: '' }
    addOptimistic({ id: 'pending', text, sending: true })
    try {
      // ?delay is a DummyJSON feature; it makes the optimistic state visible.
      await api.post('/comments/add', { body: text, postId: 1, userId: 1 }, { params: { delay: 1000 } })
      // State set after an await needs its own transition to commit together with the action.
      startTransition(() => setSaved((current) => [...current, { id: crypto.randomUUID(), text }]))
      return { error: null, draft: '' }
    } catch (cause) {
      // The optimistic comment is rolled back automatically. React also resets the form, so hand the text back.
      return { error: errorMessage(cause), draft: text }
    }
  }, { error: null, draft: '' })

  return (
    <Demo title="useActionState + useOptimistic + useFormStatus" note="A React 19 form action. The comment appears before the server answers.">
      <ul className="mb-3 space-y-1">
        {comments.map((c) => <li key={c.id} className={c.sending ? 'text-muted' : ''}>{c.text}{c.sending && ' (sending…)'}</li>)}
      </ul>
      <form action={submit} className="flex gap-2">
        <input name="text" aria-label="Comment" placeholder="Add a comment…" defaultValue={draft} className={inputClass} />
        <SubmitButton />
      </form>
      {error && <p role="alert" className="mt-2 text-red-700 dark:text-red-400">{error}</p>}
    </Demo>
  )
}

const ROWS = Array.from({ length: 5000 }, (_, i) => `Item ${i + 1}`)
const SlowList = memo(function SlowList({ filter }: { filter: string }) {
  const matches = ROWS.filter((row) => row.includes(filter))
  return (
    <ul className="h-40 overflow-auto rounded border border-line p-2" tabIndex={0} aria-label="Filtered items">
      {matches.map((row) => <li key={row}>{row}</li>)}
    </ul>
  )
})

function DeferredDemo() {
  const [text, setText] = useState('')
  const deferred = useDeferredValue(text)
  return (
    <Demo title="useDeferredValue" note="The input stays responsive while 5,000 rows re-render at lower priority.">
      <input aria-label="Filter items" placeholder="Filter, e.g. 42" className={`${inputClass} mb-3`} value={text} onChange={(e) => setText(e.target.value)} />
      <div className={deferred === text ? '' : 'opacity-50'}><SlowList filter={deferred} /></div>
    </Demo>
  )
}

export const AsyncDemos = () => <><UseDemo /><OptimisticDemo /><DeferredDemo /></>
