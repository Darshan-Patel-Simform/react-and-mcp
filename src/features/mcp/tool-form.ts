import type { Tool } from '@modelcontextprotocol/client'
import { z } from 'zod'

export interface ToolField {
  name: string
  kind: 'text' | 'number' | 'integer' | 'boolean' | 'choice' | 'json'
  options: string[]
  required: boolean
  description?: string
  defaultValue: string
}

// Schemas come from the server, so read only what the form needs and tolerate the rest.
const propertySchema = z.object({
  type: z.union([z.string().transform((t) => [t]), z.array(z.string())]).catch([]),
  description: z.string().optional().catch(undefined),
  enum: z.array(z.unknown()).catch([]),
  default: z.unknown().optional(),
}).catch({ type: [], description: undefined, enum: [], default: undefined })

function kindOf(types: string[], options: string[]): ToolField['kind'] {
  if (options.length) return 'choice'
  // Optional .NET parameters are published as e.g. ["string", "null"].
  const [type, ...others] = types.filter((t) => t !== 'null')
  if (others.length) return 'json'
  if (type === 'string') return 'text'
  if (type === 'integer' || type === 'number' || type === 'boolean') return type
  return 'json'
}

/** Turn a tool's JSON Schema into a flat list of form fields. */
export function toolFields({ inputSchema }: Pick<Tool, 'inputSchema'>): ToolField[] {
  return Object.entries(inputSchema.properties ?? {}).map(([name, raw]) => {
    const property = propertySchema.parse(raw)
    const options = property.enum.filter((v) => typeof v === 'string')
    const kind = kindOf(property.type, options)
    const fallback = property.default ?? ''
    return {
      name,
      kind,
      options: kind === 'boolean' ? ['true', 'false'] : options,
      required: inputSchema.required?.includes(name) ?? false,
      description: property.description,
      defaultValue: typeof fallback === 'object' ? JSON.stringify(fallback) : String(fallback),
    }
  })
}

/** Convert form text to typed arguments. Blank fields are left out so the server applies its defaults. */
export function toArguments(fields: ToolField[], form: FormData): Record<string, unknown> {
  const args: Record<string, unknown> = {}
  for (const { name, kind } of fields) {
    const text = String(form.get(name) ?? '')
    if (text.trim() === '') continue
    if (kind === 'number' || kind === 'integer') args[name] = Number(text)
    else if (kind === 'boolean') args[name] = text === 'true'
    else if (kind === 'json') {
      try {
        args[name] = JSON.parse(text)
      } catch {
        throw new Error(`${name} must be valid JSON`)
      }
    } else args[name] = text
  }
  return args
}
