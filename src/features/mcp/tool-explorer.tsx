import type { Tool } from '@modelcontextprotocol/client'
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { FormField } from '@/components/form-field'
import { Badge, Button, buttonClass, Card, ErrorPanel, inputClass } from '@/components/ui'
import { errorMessage } from '@/lib/api-error'
import { restockRequestsQuery, toolsQuery } from './api'
import { callTool, textOf } from './client'
import { toArguments, toolFields, type ToolField } from './tool-form'

/** Knows nothing about the individual tools: a tool added to the server appears here with a working form. */
export function ToolExplorer() {
  const { data: tools } = useSuspenseQuery(toolsQuery)
  const [selected, setSelected] = useState(tools[0]?.name)
  const tool = tools.find((t) => t.name === selected) ?? tools[0]
  if (!tool) return <p className="text-sm text-muted">The server has no tools.</p>

  return (
    <div className="grid gap-4 md:grid-cols-[16rem_1fr]">
      <ul className="space-y-1">
        {tools.map((t) => (
          <li key={t.name}>
            <button
              type="button"
              aria-pressed={t === tool}
              onClick={() => setSelected(t.name)}
              className={buttonClass(t === tool ? 'primary' : 'ghost', 'w-full justify-start!')}
            >
              {t.title ?? t.name}
            </button>
          </li>
        ))}
      </ul>
      <ToolRunner key={tool.name} tool={tool} />
    </div>
  )
}

function ToolRunner({ tool }: { tool: Tool }) {
  const queryClient = useQueryClient()
  const fields = toolFields(tool)
  const readOnly = tool.annotations?.readOnlyHint === true
  const run = useMutation({
    mutationFn: async (form: FormData) => callTool(tool.name, toArguments(fields, form)),
    onSuccess: () => {
      if (!readOnly) return queryClient.invalidateQueries({ queryKey: restockRequestsQuery.queryKey })
    },
    meta: { handlesError: true },
  })
  const result = run.data

  return (
    <Card className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-mono text-sm font-medium">{tool.name}</h3>
        <Badge>{readOnly ? 'Read only' : 'Changes data'}</Badge>
      </div>
      <p className="mt-1 text-sm text-muted">{tool.description}</p>
      <form
        className="mt-4 space-y-3"
        onSubmit={(event) => {
          event.preventDefault()
          run.mutate(new FormData(event.currentTarget))
        }}
      >
        {fields.map((field) => <ArgumentField key={field.name} field={field} />)}
        <Button type="submit" disabled={run.isPending}>{run.isPending ? 'Running…' : 'Run tool'}</Button>
      </form>
      <div aria-live="polite" className="mt-4">
        {run.isError && <ErrorPanel message={errorMessage(run.error)} />}
        {result?.isError && <ErrorPanel message={textOf(result)} />}
        {result && !result.isError && (
          <pre tabIndex={0} aria-label="Tool result" className="max-h-96 overflow-auto rounded-lg border border-line bg-page p-3 text-xs">
            {result.structuredContent === undefined ? textOf(result) : JSON.stringify(result.structuredContent, null, 2)}
          </pre>
        )}
      </div>
    </Card>
  )
}

function ArgumentField({ field }: { field: ToolField }) {
  const id = useId()
  const { name, kind, options, required, description, defaultValue } = field
  const label = description ? `${name} - ${description}` : name

  if (options.length) {
    return (
      <div>
        <label htmlFor={id} className="mb-1 block text-sm font-medium">{label}</label>
        <select id={id} name={name} required={required} defaultValue={defaultValue} className={inputClass}>
          <option value="">Not set</option>
          {options.map((option) => <option key={option}>{option}</option>)}
        </select>
      </div>
    )
  }
  const numeric = kind === 'number' || kind === 'integer'
  return (
    <FormField
      label={label}
      name={name}
      required={required}
      defaultValue={defaultValue}
      type={numeric ? 'number' : 'text'}
      step={kind === 'number' ? 'any' : undefined}
      placeholder={kind === 'json' ? 'JSON' : undefined}
    />
  )
}
