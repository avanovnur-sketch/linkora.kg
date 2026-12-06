import { useEffect } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Newspaper } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/display'
import { HistoryNav } from '@/components/ui/HistoryNav'
import { ROUTES } from '@/constants/routes'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useAuth } from '@/features/auth/AuthProvider'
import { CommentsSection } from '@/features/community/CommentsSection'
import { CommunityProvider } from '@/features/community/CommunityProvider'
import { PostCard } from '@/features/community/PostCard'
import { PostSkeleton } from '@/features/community/PostList'
import { queryKeys } from '@/lib/queryKeys'
import { communityService } from '@/services/community.service'

export default function PostPage() {
  const { postId = '' } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const { hash } = useLocation()
  const query = useQuery({
    queryKey: queryKeys.post(postId, user?.id ?? null),
    queryFn: () => communityService.post(postId),
    retry: false,
  })
  usePageTitle(query.data && (query.data.title || `Публикация · ${query.data.author.name}`))

  // Переход по ссылке «Комментарии» — прокрутить к ним после загрузки
  const loaded = query.isSuccess
  useEffect(() => {
    if (loaded && hash === '#comments') {
      requestAnimationFrame(() => document.getElementById('comments')?.scrollIntoView({ behavior: 'smooth' }))
    }
  }, [loaded, hash])

  return (
    <CommunityProvider>
      <div className="mx-auto max-w-3xl space-y-6">
        <HistoryNav fallback={ROUTES.community} />
        {query.isPending ? (
          <PostSkeleton />
        ) : query.isError || !query.data ? (
          <EmptyState
            icon={<Newspaper className="size-5" />}
            title="Публикация не найдена"
            description="Возможно, её удалили или автор ограничил доступ."
            action={
              <Link to={ROUTES.community}>
                <Button size="sm" variant="outline">
                  В ленту
                </Button>
              </Link>
            }
          />
        ) : (
          <>
            <PostCard post={query.data} detailed onDeleted={() => navigate(ROUTES.community, { replace: true })} />
            <CommentsSection post={query.data} />
          </>
        )}
      </div>
    </CommunityProvider>
  )
}
