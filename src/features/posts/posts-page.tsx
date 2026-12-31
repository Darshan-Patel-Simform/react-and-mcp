import { useInfiniteQuery } from '@tanstack/react-query'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useEffect, useRef } from 'react'
import { z } from 'zod'
import { ErrorPanel, Loading, PageHeader } from '@/components/ui'
import { errorMessage } from '@/lib/api-error'
import { postsApi, request } from '@/lib/http'

const postSchema = z.object({ id: z.number(), title: z.string(), body: z.string() })
const PAGE_SIZE = 20

export function Component() {
  const query = useInfiniteQuery({
    queryKey: ['posts'],
    queryFn: ({ pageParam, signal }) =>
      request(z.array(postSchema), { url: '/posts', params: { _page: pageParam, _limit: PAGE_SIZE }, signal }, postsApi),
    initialPageParam: 1,
    getNextPageParam: (lastPage, _pages, lastParam) => (lastPage.length < PAGE_SIZE ? undefined : lastParam + 1),
  })
  const posts = query.data?.pages.flat() ?? []
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = query

  const scrollRef = useRef<HTMLDivElement>(null)
  const virtualizer = useVirtualizer({
    count: posts.length + (hasNextPage ? 1 : 0),
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 110,
    overscan: 5,
  })
  const items = virtualizer.getVirtualItems()
  const reachedEnd = (items.at(-1)?.index ?? -1) >= posts.length - 1

  useEffect(() => {
    // After a failure, wait for the user to retry instead of looping.
    if (posts.length > 0 && reachedEnd && hasNextPage && !isFetchingNextPage && !isFetchNextPageError) fetchNextPage()
  }, [posts.length, reachedEnd, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage])

  return (
    <>
      <PageHeader
        title="Posts"
        description={`Infinite scroll with virtualisation: ${posts.length} posts loaded, ${items.length} rows in the DOM. Served by JSONPlaceholder through a second axios client that never sees the auth token.`}
      />
      {query.isPending ? <Loading label="Loading posts…" />
        : query.isError && posts.length === 0 ? <ErrorPanel message={errorMessage(query.error)} onRetry={() => query.refetch()} />
        : (
          <div ref={scrollRef} tabIndex={0} role="region" aria-label="Posts" className="h-[65vh] overflow-auto rounded-xl border border-line bg-surface">
            <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
              {items.map((item) => {
                const post = posts[item.index]
                return (
                  <article
                    key={item.key}
                    ref={virtualizer.measureElement}
                    data-index={item.index}
                    className="absolute inset-x-0 top-0 border-b border-line p-4"
                    style={{ transform: `translateY(${item.start}px)` }}
                  >
                    {post ? (
                      <>
                        <h2 className="font-medium">{post.id}. {post.title}</h2>
                        <p className="mt-1 text-sm text-muted">{post.body}</p>
                      </>
                    ) : isFetchNextPageError ? (
                      <ErrorPanel message={errorMessage(query.error)} onRetry={() => fetchNextPage()} />
                    ) : <Loading label="Loading more…" />}
                  </article>
                )
              })}
            </div>
          </div>
        )}
    </>
  )
}
