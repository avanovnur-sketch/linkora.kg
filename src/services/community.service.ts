import { FEED_PAGE_SIZE, GROUPS_PAGE_SIZE, MEMBERS_PAGE_SIZE } from '@/constants/community'
import { AppError, getErrorMessage } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import type {
  EventType,
  FeedTab,
  FollowStats,
  FollowUser,
  Group,
  GroupInput,
  GroupMember,
  GroupMemberAction,
  MemberStatus,
  PopularTag,
  Post,
  PostComment,
  PostInput,
  PostKind,
  ReactionKey,
} from '@/types/community'
import type { Json } from '@/types/database'
import { storageService } from './storage.service'

async function rpc<T>(fn: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await fn
  if (error) throw new AppError(getErrorMessage(error))
  return data as T
}

export type FeedFilters = { tab: FeedTab; kind: PostKind | null; tag: string | null }

/** Курсор следующей страницы: время для «Нового», смещение для «Популярного» */
export type FeedCursor = { before?: string; offset?: number } | undefined

export const communityService = {
  feed(f: FeedFilters, cursor: FeedCursor) {
    return rpc<Post[]>(
      supabase.rpc('get_feed', {
        p_tab: f.tab,
        p_kind: f.kind ?? undefined,
        p_tag: f.tag ?? undefined,
        p_before: cursor?.before,
        p_offset: cursor?.offset ?? 0,
        p_limit: FEED_PAGE_SIZE,
      }),
    )
  },
  post(id: string) {
    return rpc<Post>(supabase.rpc('get_post', { p_post_id: id }))
  },
  userPosts(username: string, before?: string) {
    return rpc<Post[]>(supabase.rpc('get_user_posts', { p_username: username, p_before: before, p_limit: FEED_PAGE_SIZE }))
  },
  bookmarks(before?: string) {
    return rpc<Post[]>(supabase.rpc('get_bookmarks', { p_before: before, p_limit: FEED_PAGE_SIZE }))
  },
  events(scope: 'upcoming' | 'past', type: EventType | null, offset = 0) {
    return rpc<Post[]>(
      supabase.rpc('get_events', { p_scope: scope, p_type: type ?? undefined, p_offset: offset, p_limit: FEED_PAGE_SIZE }),
    )
  },
  popularTags() {
    return rpc<PopularTag[]>(supabase.rpc('get_popular_tags', { p_limit: 15 }))
  },

  save(id: string | null, data: PostInput) {
    return rpc<Post>(supabase.rpc('save_post', { p_post_id: id ?? undefined, p_data: data as unknown as Json }))
  },
  async remove(id: string, userId: string) {
    const images = await rpc<string[]>(supabase.rpc('delete_post', { p_post_id: id }))
    // Фото автора удаляем из хранилища (ошибка здесь не мешает удалению публикации)
    if (images?.length) await storageService.removePaths('community', userId, images).catch(() => undefined)
  },
  uploadImage(userId: string, file: File) {
    return storageService.uploadPath('community', userId, file)
  },
  discardImages(userId: string, paths: string[]) {
    return storageService.removePaths('community', userId, paths).catch(() => undefined)
  },
  imageUrl(path: string) {
    return storageService.publicUrl('community', path)
  },

  react(id: string, reaction: ReactionKey) {
    return rpc<Post>(supabase.rpc('toggle_post_reaction', { p_post_id: id, p_reaction: reaction }))
  },
  bookmark(id: string) {
    return rpc<Post>(supabase.rpc('toggle_bookmark', { p_post_id: id }))
  },
  vote(id: string, option: number) {
    return rpc<Post>(supabase.rpc('vote_poll', { p_post_id: id, p_option: option }))
  },
  going(id: string) {
    return rpc<Post>(supabase.rpc('toggle_event_going', { p_post_id: id }))
  },
  acceptAnswer(postId: string, commentId: string | null) {
    return rpc<Post>(supabase.rpc('accept_answer', { p_post_id: postId, p_comment_id: commentId }))
  },

  comments(postId: string) {
    return rpc<PostComment[]>(supabase.rpc('get_comments', { p_post_id: postId }))
  },
  addComment(postId: string, body: string, parentId?: string) {
    return rpc<PostComment>(supabase.rpc('add_comment', { p_post_id: postId, p_body: body, p_parent_id: parentId }))
  },
  editComment(id: string, body: string) {
    return rpc<PostComment>(supabase.rpc('edit_comment', { p_comment_id: id, p_body: body }))
  },
  deleteComment(id: string) {
    return rpc<void>(supabase.rpc('delete_comment', { p_comment_id: id }))
  },
  likeComment(id: string) {
    return rpc<{ liked: boolean; likes_count: number }>(supabase.rpc('toggle_comment_like', { p_comment_id: id }))
  },

  follow(userId: string, follow: boolean) {
    return rpc<FollowStats>(supabase.rpc('follow_user', { p_user_id: userId, p_follow: follow }))
  },
  followStats(username: string) {
    return rpc<FollowStats>(supabase.rpc('get_follow_stats', { p_username: username }))
  },
  followList(username: string, kind: 'followers' | 'following', offset = 0) {
    return rpc<FollowUser[]>(supabase.rpc('get_follow_list', { p_username: username, p_kind: kind, p_offset: offset, p_limit: 30 }))
  },

  // Группы
  groups(scope: 'all' | 'mine', search: string, offset = 0) {
    return rpc<Group[]>(
      supabase.rpc('get_groups', { p_scope: scope, p_search: search || undefined, p_offset: offset, p_limit: GROUPS_PAGE_SIZE }),
    )
  },
  group(slug: string) {
    return rpc<Group>(supabase.rpc('get_group', { p_slug: slug }))
  },
  groupFeed(groupId: string, kind: PostKind | null, before?: string) {
    return rpc<Post[]>(
      supabase.rpc('get_group_feed', { p_group_id: groupId, p_kind: kind ?? undefined, p_before: before, p_limit: FEED_PAGE_SIZE }),
    )
  },
  saveGroup(id: string | null, data: GroupInput) {
    return rpc<Group>(supabase.rpc('save_group', { p_group_id: id ?? undefined, p_data: data as unknown as Json }))
  },
  async deleteGroup(id: string, userId: string) {
    const images = await rpc<string[]>(supabase.rpc('delete_group', { p_group_id: id }))
    if (images?.length) await storageService.removePaths('community', userId, images).catch(() => undefined)
  },
  joinGroup(id: string) {
    return rpc<Group>(supabase.rpc('join_group', { p_group_id: id }))
  },
  leaveGroup(id: string) {
    return rpc<Group>(supabase.rpc('leave_group', { p_group_id: id }))
  },
  groupMembers(groupId: string, status: MemberStatus, offset = 0) {
    return rpc<GroupMember[]>(
      supabase.rpc('get_group_members', { p_group_id: groupId, p_status: status, p_offset: offset, p_limit: MEMBERS_PAGE_SIZE }),
    )
  },
  manageMember(groupId: string, userId: string, action: GroupMemberAction) {
    return rpc<Group>(supabase.rpc('manage_group_member', { p_group_id: groupId, p_user_id: userId, p_action: action }))
  },
}
