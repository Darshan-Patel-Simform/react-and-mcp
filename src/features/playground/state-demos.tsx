import {
  createContext, memo, use, useCallback, useImperativeHandle, useMemo, useReducer, useRef, useState,
  type Dispatch, type Ref,
} from 'react'
import { Button, inputClass } from '@/components/ui'
import { useOnlineStatus } from '@/hooks/use-online-status'
import { counterReducer, initialCounter, type CounterAction } from './counter-reducer'
import { Demo } from './demo'

const CounterContext = createContext<Dispatch<CounterAction> | null>(null)

/** Gets dispatch from context, so no callbacks are passed down as props. */
function CounterButtons() {
  const dispatch = use(CounterContext)!
  return (
    <div className="flex gap-2">
      <Button variant="secondary" onClick={() => dispatch({ type: 'add', amount: -1 })}>−1</Button>
      <Button variant="secondary" onClick={() => dispatch({ type: 'add', amount: 1 })}>+1</Button>
      <Button variant="secondary" onClick={() => dispatch({ type: 'undo' })}>Undo</Button>
    </div>
  )
}

function ReducerDemo() {
  const [state, dispatch] = useReducer(counterReducer, initialCounter)
  return (
    <Demo title="useReducer + context" note="State transitions live in a pure, unit-tested reducer.">
      <p className="mb-3">Count: <strong>{state.value}</strong> ({state.history.length} undo steps)</p>
      <CounterContext value={dispatch}><CounterButtons /></CounterContext>
    </Demo>
  )
}

const Expensive = memo(function Expensive({ numbers, onPick }: { numbers: number[]; onPick: (n: number) => void }) {
  const renderedAt = new Date().toLocaleTimeString()
  return (
    <div>
      <p className="mb-2">Child last rendered at {renderedAt}</p>
      <div className="flex gap-2">{numbers.map((n) => <Button key={n} variant="secondary" onClick={() => onPick(n)}>{n}</Button>)}</div>
    </div>
  )
})

function MemoDemo() {
  const [text, setText] = useState('')
  const [limit, setLimit] = useState(3)
  const [picked, setPicked] = useState<number>()
  const numbers = useMemo(() => Array.from({ length: limit }, (_, i) => (i + 1) * 10), [limit])
  const onPick = useCallback((n: number) => setPicked(n), [])
  return (
    <Demo title="memo, useMemo, useCallback" note="Typing re-renders the parent, but the memoised child keeps its timestamp.">
      <input aria-label="Type here" placeholder="Type here…" className={`${inputClass} mb-3`} value={text} onChange={(e) => setText(e.target.value)} />
      <Expensive numbers={numbers} onPick={onPick} />
      <div className="mt-3 flex items-center gap-3">
        <Button variant="secondary" onClick={() => setLimit((l) => (l % 5) + 1)}>Change child props</Button>
        {picked !== undefined && <span>Picked {picked}</span>}
      </div>
    </Demo>
  )
}

interface SearchHandle { focus: () => void; clear: () => void }

/** ref is an ordinary prop in React 19. */
function SearchInput({ ref }: { ref: Ref<SearchHandle> }) {
  const input = useRef<HTMLInputElement>(null)
  useImperativeHandle(ref, () => ({
    focus: () => input.current?.focus(),
    clear: () => { if (input.current) input.current.value = '' },
  }), [])
  return <input ref={input} aria-label="Controlled by ref" className={inputClass} defaultValue="Controlled by ref" />
}

function RefDemo() {
  const search = useRef<SearchHandle>(null)
  return (
    <Demo title="useRef + useImperativeHandle" note="The child exposes only focus() and clear(), not its DOM node.">
      <SearchInput ref={search} />
      <div className="mt-3 flex gap-2">
        <Button variant="secondary" onClick={() => search.current?.focus()}>Focus</Button>
        <Button variant="secondary" onClick={() => search.current?.clear()}>Clear</Button>
      </div>
    </Demo>
  )
}

function OnlineDemo() {
  const online = useOnlineStatus()
  return (
    <Demo title="useSyncExternalStore" note="A custom hook subscribed to a browser API. Toggle offline in DevTools.">
      <p>{online ? '● Online' : '○ Offline'}</p>
    </Demo>
  )
}

export const StateDemos = () => <><ReducerDemo /><MemoDemo /><RefDemo /><OnlineDemo /></>
