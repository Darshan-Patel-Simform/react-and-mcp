import { z } from 'zod'

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})
export type LoginInput = z.infer<typeof loginSchema>

export const roleSchema = z.enum(['admin', 'moderator', 'user'])
export type Role = z.infer<typeof roleSchema>

// Zod strips unknown keys, so the password and card data DummyJSON returns never reach our state.
export const userSchema = z.object({
  id: z.number(),
  username: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string(),
  image: z.string(),
  role: roleSchema,
})
export type User = z.infer<typeof userSchema>

export const loginResponseSchema = z.object({ accessToken: z.string(), refreshToken: z.string() })
