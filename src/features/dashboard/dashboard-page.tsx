import { useSuspenseQuery } from '@tanstack/react-query'
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { z } from 'zod'
import { QueryBoundary } from '@/components/query-boundary'
import { Card, PageHeader } from '@/components/ui'
import { formatNumber } from '@/lib/format'
import { request } from '@/lib/http'
import { useAuthStore } from '@/stores/auth-store'

const statsSchema = z.object({
  products: z.array(z.object({ category: z.string(), stock: z.number(), rating: z.number() })),
})
const LOW_STOCK = 10

/** `select` derives view data from the cached response; it re-runs only when the data changes. */
function summarise({ products }: z.infer<typeof statsSchema>) {
  const counts = new Map<string, number>()
  for (const { category } of products) counts.set(category, (counts.get(category) ?? 0) + 1)
  return {
    total: products.length,
    categories: counts.size,
    lowStock: products.filter((p) => p.stock < LOW_STOCK).length,
    averageRating: products.reduce((sum, p) => sum + p.rating, 0) / (products.length || 1),
    byCategory: [...counts].map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count),
  }
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-3xl font-semibold">{value}</p>
    </Card>
  )
}

function Stats() {
  const { data } = useSuspenseQuery({
    queryKey: ['stats'],
    queryFn: ({ signal }) =>
      request(statsSchema, { url: '/products', params: { limit: 0, select: 'category,stock,rating' }, signal }),
    select: summarise,
  })
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Products" value={formatNumber(data.total)} />
        <Stat label="Categories" value={formatNumber(data.categories)} />
        <Stat label="Average rating" value={data.averageRating.toFixed(2)} />
        <Stat label={`Low stock (under ${LOW_STOCK})`} value={formatNumber(data.lowStock)} />
      </div>
      <Card>
        <h2 className="mb-4 font-semibold">Products per category, eight largest</h2>
        <ResponsiveContainer width="100%" height={320}>
          <BarChart data={data.byCategory.slice(0, 8)} layout="vertical" margin={{ right: 32 }}>
            <CartesianGrid horizontal={false} stroke="var(--line)" />
            <XAxis type="number" allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis type="category" dataKey="category" width={150} tick={{ fill: 'var(--ink)', fontSize: 12 }} axisLine={{ stroke: 'var(--line)' }} tickLine={false} />
            <Tooltip
              cursor={{ fill: 'var(--page)' }}
              contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 8 }}
              itemStyle={{ color: 'var(--ink)' }}
            />
            <Bar dataKey="count" name="Products" fill="var(--series-1)" barSize={20} radius={[0, 4, 4, 0]} isAnimationActive={false}>
              <LabelList dataKey="count" position="right" fill="var(--ink)" fontSize={12} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer text-muted">Show all categories as a table</summary>
          <table className="mt-2 w-full max-w-sm">
            <thead><tr className="text-left"><th scope="col">Category</th><th scope="col">Products</th></tr></thead>
            <tbody>{data.byCategory.map((c) => <tr key={c.category}><td>{c.category}</td><td>{c.count}</td></tr>)}</tbody>
          </table>
        </details>
      </Card>
    </div>
  )
}

export function Component() {
  const firstName = useAuthStore((s) => s.user?.firstName)
  return (
    <>
      <PageHeader title={`Welcome, ${firstName}`} description="Live figures from the DummyJSON catalogue." />
      <QueryBoundary><Stats /></QueryBoundary>
    </>
  )
}
