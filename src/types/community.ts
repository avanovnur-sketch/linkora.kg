import type { UserCard } from './projects'

export type PostKind = 'post' | 'question' | 'event' | 'showcase'
export type ReactionKey = 'like' | 'heart' | 'fire' | 'clap' | 'idea' | 'laugh'
export type EventType = 'meetup' | 'conference' | 'webinar' | 'hackathon' | 'contest' | 'other'
export type FeedTab = 'new' | 'following' | 'popular'

export type Poll = {
  options: string[]
  counts: number[]
  total: number
  my_vote: number | null
  ends_at: string | null
  closed: boolean
}

export type PostEvent = {
  type: EventType
  starts_at: string
  ends_at: string | null
  online: boolean
  location: string | null
  url: string | null
  going_count: number
  i_going: boolean
  finished: boolean
}

/** Публикация без вложенного репоста (RPC post_core_json) */
export type PostCore = {
  id: string
  kind: PostKind
  author: UserCard
  title: string | null
  body: string
  images: string[]
  link_url: string | null
  repo_url: string | null
  tags: string[]
  created_at: string
  edited_at: string | null
  reactions_count: number
  comments_count: number
  reposts_count: number
  reactions: Partial<Record<ReactionKey, number>>
  my_reaction: ReactionKey | null
  bookmarked: boolean
  is_mine: boolean
  accepted_comment_id: string | null
  poll: Poll | null
  event: PostEvent | null
}

export type UnavailablePost = { id: string; unavailable: true }

export type Post = PostCore & {
  repost_of: PostCore | UnavailablePost | null
  bookmarked_at?: string
}

export type PostComment = {
  id: string
  post_id: string
  parent_id: string | null
  author: UserCard | null
  body: string | null
  deleted: boolean
  likes_count: number
  liked: boolean
  is_mine: boolean
  created_at: string
  edited_at: string | null
}

/** Данные для save_post */
export type PostInput = {
  kind?: PostKind
  title?: string
  body?: string
  images?: string[]
  link_url?: string
  repo_url?: string
  tags?: string[]
  poll_options?: string[]
  poll_ends_at?: string | null
  event_type?: EventType
  event_starts_at?: string
  event_ends_at?: string | null
  event_online?: boolean
  event_location?: string
  event_url?: string
  repost_of?: string
}

export type FollowStats = {
  user_id: string
  followers: number
  following: number
  posts: number
  i_follow: boolean
  follows_me: boolean
}

export type FollowUser = UserCard & { i_follow: boolean }
export type PopularTag = { tag: string; count: number }
