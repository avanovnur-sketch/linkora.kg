import { useInfiniteQuery } from '@tanstack/react-query'
import { Newspaper, PenSquare } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/display'
import { FEED_PAGE_SIZE } from '@/constants/community'
import { useAuth } from '@/features/auth/AuthProvider'
import { queryKeys } from '@/lib/queryKeys'
import { communityService } from '@/services/community.service'
import { CommunityProvider } from './CommunityProvider'
import { useCommunityActions } from './context'
import { PostList } from './PostList'

/** Публикации пользователя в его профиле */
export function UserPosts({ username, isOwner }: { username: string; isOwner: boolean }) {
  return (
    <CommunityProvider>
      <UserPostsInner username={username} isOwner={isOwner} />
    </CommunityProvider>
  )
}

function UserPostsInner({ username, isOwner }: { username: string; isOwner: boolean }) {
  const { user } = useAuth()
  const actions = useCommunityActions()
  const query = useInfiniteQuery({
    queryKey: queryKeys.userPosts(username, user?.id ?? null),
    queryFn: ({ pageParam }) => communityService.userPosts(username, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.length < FEED_PAGE_SIZE ? undefined : last[last.length - 1]?.created_at),
  })

  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Newspaper className="size-[18px]" /> Публикации
        </h2>
        {isOwner && (
          <Button size="sm" onClick={() => actions.compose({ mode: 'new' })}>
            <PenSquare className="size-4" /> Написать
          </Button>
        )}
      </div>
      <PostList
        query={query}
        empty={
          <EmptyState
            icon={<Newspaper className="size-5" />}
            title="Публикаций пока нет"
            description={isOwner ? 'Расскажите о проекте, задайте вопрос или анонсируйте событие.' : undefined}
          />
        }
      />
    </section>
  )
}
