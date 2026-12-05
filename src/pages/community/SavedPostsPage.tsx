import { Link } from 'react-router'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Bookmark } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState, PageHeader } from '@/components/ui/display'
import { FEED_PAGE_SIZE } from '@/constants/community'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { CommunityProvider } from '@/features/community/CommunityProvider'
import { PostList } from '@/features/community/PostList'
import { queryKeys } from '@/lib/queryKeys'
import { communityService } from '@/services/community.service'

export default function SavedPostsPage() {
  const { user } = useAuth()
  const query = useInfiniteQuery({
    queryKey: queryKeys.bookmarks(user!.id),
    queryFn: ({ pageParam }) => communityService.bookmarks(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.length < FEED_PAGE_SIZE ? undefined : last[last.length - 1]?.bookmarked_at),
  })

  return (
    <CommunityProvider>
      <div className="mx-auto max-w-3xl">
        <PageHeader title="Закладки" description="Публикации, которые вы сохранили. Их видите только вы." />
        <PostList
          query={query}
          empty={
            <EmptyState
              icon={<Bookmark className="size-5" />}
              title="Закладок пока нет"
              description="Нажмите на значок закладки у публикации, чтобы сохранить её здесь."
              action={
                <Link to={ROUTES.community}>
                  <Button size="sm" variant="outline">
                    В ленту
                  </Button>
                </Link>
              }
            />
          }
        />
      </div>
    </CommunityProvider>
  )
}
