import { z } from 'zod'

/** Fail fast at startup when configuration is wrong, instead of on the first request. */
const envSchema = z.object({
  VITE_API_URL: z.url().default('https://dummyjson.com'),
  VITE_POSTS_API_URL: z.url().default('https://jsonplaceholder.typicode.com'),
  VITE_MCP_URL: z.url().default('http://localhost:5100/mcp'),
})

export const env = envSchema.parse(import.meta.env)
