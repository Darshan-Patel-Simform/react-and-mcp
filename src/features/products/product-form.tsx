import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useId } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { FormField } from '@/components/form-field'
import { Modal } from '@/components/modal'
import { Button, inputClass } from '@/components/ui'
import { categoriesQuery, useCreateProduct, useUpdateProduct } from './api'
import { productFormSchema, type Product, type ProductFormValues } from './schemas'

interface FormProps {
  defaultValues?: ProductFormValues
  isPending: boolean
  onSubmit: (values: ProductFormValues) => void
}

function ProductForm({ defaultValues, isPending, onSubmit }: FormProps) {
  const categoryId = useId()
  const { data: categories = [], isPending: loadingCategories, isError } = useQuery(categoriesQuery)
  const { register, control, handleSubmit, formState: { errors, isDirty } } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: defaultValues ?? { title: '', description: '', category: '', tags: [] },
  })
  const { fields, append, remove } = useFieldArray({ control, name: 'tags' })

  // The select must have its options before RHF sets the default value on it.
  if (loadingCategories) return <p role="status" className="text-sm text-muted">Loading categories…</p>

  return (
    <form noValidate className="space-y-4" onSubmit={handleSubmit(onSubmit)}>
      <FormField label="Title" error={errors.title?.message} {...register('title')} />
      <FormField label="Description" error={errors.description?.message} {...register('description')} />
      <div>
        <label htmlFor={categoryId} className="mb-1 block text-sm font-medium">Category</label>
        <select id={categoryId} className={inputClass} aria-invalid={errors.category ? true : undefined} {...register('category')}>
          <option value="">Choose…</option>
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
        {(errors.category || isError) && (
          <p className="mt-1 text-xs text-red-700 dark:text-red-400">{isError ? 'Could not load categories' : errors.category?.message}</p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-4">
        <FormField label="Price" type="number" step="0.01" error={errors.price?.message} {...register('price', { valueAsNumber: true })} />
        <FormField label="Stock" type="number" error={errors.stock?.message} {...register('stock', { valueAsNumber: true })} />
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Tags</legend>
        {fields.map((field, index) => (
          <div key={field.id} className="flex items-end gap-2">
            <div className="flex-1">
              <FormField label={`Tag ${index + 1}`} error={errors.tags?.[index]?.value?.message} {...register(`tags.${index}.value`)} />
            </div>
            <Button variant="ghost" aria-label={`Remove tag ${index + 1}`} onClick={() => remove(index)}>✕</Button>
          </div>
        ))}
        <Button variant="secondary" disabled={fields.length >= 5} onClick={() => append({ value: '' })}>Add tag</Button>
      </fieldset>
      <Button type="submit" className="w-full" disabled={isPending || !isDirty}>{isPending ? 'Saving…' : 'Save'}</Button>
    </form>
  )
}

export function CreateProductModal({ onClose }: { onClose: () => void }) {
  const create = useCreateProduct()
  return (
    <Modal title="New product" onClose={onClose}>
      <ProductForm isPending={create.isPending} onSubmit={(v) => create.mutate(v, { onSuccess: onClose })} />
    </Modal>
  )
}

export function EditProductModal({ product, onClose }: { product: Product; onClose: () => void }) {
  const update = useUpdateProduct(product.id)
  const { title, description, category, price, stock, tags } = product
  return (
    <Modal title="Edit product" onClose={onClose}>
      <ProductForm
        defaultValues={{ title, description, category, price, stock, tags: tags.map((value) => ({ value })) }}
        isPending={update.isPending}
        onSubmit={(v) => update.mutate(v, { onSuccess: onClose })}
      />
    </Modal>
  )
}
