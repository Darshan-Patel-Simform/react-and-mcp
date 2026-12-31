import { z } from 'zod'

export const productSchema = z.object({
  id: z.number(),
  title: z.string(),
  description: z.string(),
  category: z.string(),
  brand: z.string().optional(),
  price: z.number(),
  rating: z.number(),
  stock: z.number(),
  tags: z.array(z.string()),
  thumbnail: z.string(),
  images: z.array(z.string()),
})
export type Product = z.infer<typeof productSchema>

export const productPageSchema = z.object({
  products: z.array(productSchema),
  total: z.number(),
})
export type ProductPage = z.infer<typeof productPageSchema>

export const categorySchema = z.object({ slug: z.string(), name: z.string() })

export const PAGE_SIZE = 10
export const sortFields = ['title', 'price', 'rating', 'stock'] as const

/** URL search params are user input: bad values fall back instead of crashing the page. */
export const productSearchSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1),
  q: z.string().catch(''),
  category: z.string().catch(''),
  sortBy: z.enum(sortFields).optional().catch(undefined),
  order: z.enum(['asc', 'desc']).catch('asc'),
})
export type ProductSearch = z.infer<typeof productSearchSchema>

export const productFormSchema = z.object({
  title: z.string().trim().min(3, 'At least 3 characters'),
  description: z.string().trim().min(10, 'At least 10 characters'),
  category: z.string().min(1, 'Choose a category'),
  // valueAsNumber turns an empty input into NaN, which Zod reports with this message.
  price: z.number('Enter a price').positive('Must be greater than 0'),
  stock: z.number('Enter a stock level').int('Whole numbers only').min(0, 'Cannot be negative'),
  tags: z.array(z.object({ value: z.string().trim().min(1, 'Enter a tag or remove it') })).max(5, 'Up to 5 tags'),
})
export type ProductFormValues = z.infer<typeof productFormSchema>
