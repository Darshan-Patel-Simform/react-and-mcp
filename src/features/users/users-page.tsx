import { useSuspenseQuery } from '@tanstack/react-query'
import {
  createColumnHelper, getCoreRowModel, getFilteredRowModel, getPaginationRowModel, getSortedRowModel, useReactTable,
} from '@tanstack/react-table'
import { useState } from 'react'
import { z } from 'zod'
import { DataTable } from '@/components/data-table'
import { Pagination } from '@/components/pagination'
import { QueryBoundary } from '@/components/query-boundary'
import { Badge, inputClass, PageHeader } from '@/components/ui'
import { request } from '@/lib/http'

const usersSchema = z.object({
  users: z.array(z.object({
    id: z.number(), firstName: z.string(), lastName: z.string(), email: z.string(), role: z.string(),
    company: z.object({ name: z.string(), title: z.string() }),
  })),
})
type UserRow = z.infer<typeof usersSchema>['users'][number]

const column = createColumnHelper<UserRow>()
const columns = [
  column.accessor((u) => `${u.firstName} ${u.lastName}`, { id: 'name', header: 'Name' }),
  column.accessor('email', { header: 'Email' }),
  column.accessor('company.name', { header: 'Company' }),
  column.accessor('role', { header: 'Role', cell: (c) => <Badge>{c.getValue()}</Badge> }),
]

function UsersTable() {
  const { data } = useSuspenseQuery({
    queryKey: ['users'],
    queryFn: ({ signal }) =>
      request(usersSchema, { url: '/users', params: { limit: 0, select: 'firstName,lastName,email,role,company' }, signal }),
  })
  const [globalFilter, setGlobalFilter] = useState('')
  const table = useReactTable({
    data: data.users,
    columns,
    state: { globalFilter },
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })
  return (
    <>
      <input
        type="search" aria-label="Filter users" placeholder="Filter all columns…"
        value={globalFilter} onChange={(e) => table.setGlobalFilter(e.target.value)}
        className={`${inputClass} mb-4 max-w-xs`}
      />
      <DataTable table={table} caption="Users" />
      <Pagination
        page={table.getState().pagination.pageIndex + 1}
        pageCount={table.getPageCount()}
        onChange={(page) => table.setPageIndex(page - 1)}
      />
    </>
  )
}

export function Component() {
  return (
    <>
      <PageHeader title="Users" description="Admin only. All rows are loaded once, then sorted, filtered and paginated in the browser." />
      <QueryBoundary><UsersTable /></QueryBoundary>
    </>
  )
}
